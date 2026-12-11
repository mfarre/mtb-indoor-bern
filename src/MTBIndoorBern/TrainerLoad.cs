namespace MTBIndoorBern;

// The rendered road, HUD and avatar physics keep their exact local slope. Only
// the trainer averages the surrounding 40 m to soften sampled elevation noise.
internal sealed class TrainerLoad
{
    public const double GradeWindowMeters = 40;
    // Riding comfort envelope, separate from the trainer's measured response.
    // At 65 rpm, 2 Nm/s is about 13.6 W/s instead of 34 W/s at the old 5 Nm/s.
    public const double TerrainTorqueRiseNmPerSecond = 2;
    private readonly RoutePoint[] points;
    private readonly double[] horizontalDistance;
    private readonly TorqueRamp torqueRamp = new();
    private int? previousGear;
    private double harderShiftAllowanceNm;
    private BikeProfile? previousBike;
    private double previousRiderKg, previousDifficulty, previousRate;
    private int previousChainring;
    private string? previousSurface;
    private double? previousCadence;
    public double TorqueNm => torqueRamp.TorqueNm;

    public TrainerLoad(Course course)
    {
        points = course.RenderPoints;
        if (points.Length < 2) throw new ArgumentException("A trainer profile needs at least two route points.", nameof(course));
        horizontalDistance = new double[points.Length];
        for (int i = 1; i < points.Length; i++)
        {
            double dx = points[i].X - points[i - 1].X, dz = points[i].Z - points[i - 1].Z;
            horizontalDistance[i] = horizontalDistance[i - 1] + Math.Sqrt(dx * dx + dz * dz);
        }
    }

    public void Reset()
    {
        torqueRamp.Reset(); previousGear = null; harderShiftAllowanceNm = 0;
        previousBike = null; previousCadence = null;
    }

    public double GradeAt(double distance)
    {
        if (!double.IsFinite(distance)) return 0;
        distance = Math.Clamp(distance, points[0].D, points[^1].D);
        var start = Sample(Math.Max(points[0].D, distance - GradeWindowMeters / 2));
        var end = Sample(Math.Min(points[^1].D, distance + GradeWindowMeters / 2));
        double length = end.Horizontal - start.Horizontal;
        // Sum the rendered horizontal segments. A straight endpoint-to-endpoint
        // chord would cut across switchbacks and invent a much steeper incline.
        double grade = length > .001 ? 100 * (end.Height - start.Height) / length : 0;
        return double.IsFinite(grade) ? grade : 0;
    }

    private (double Height, double Horizontal) Sample(double distance)
    {
        int left = 0, right = points.Length - 1;
        while (right - left > 1)
        {
            int mid = (left + right) / 2;
            if (points[mid].D <= distance) left = mid; else right = mid;
        }
        double t = (distance - points[left].D) / (points[right].D - points[left].D);
        return (points[left].Y + (points[right].Y - points[left].Y) * t,
            horizontalDistance[left] + (horizontalDistance[right] - horizontalDistance[left]) * t);
    }

    public double NextPower(double distance, double difficulty, int gear, double cadence,
        double riderKg, int chainring, BikeProfile bike, string surface, double dt,
        double torqueRiseNmPerSecond, bool easierShift = false)
    {
        if (!double.IsFinite(distance) || !double.IsFinite(cadence) || cadence <= 0)
        { Reset(); return 0; }
        double grade = GradeAt(distance);
        double target = BikeDynamics.TargetPower(grade, difficulty, gear, cadence,
            riderKg, chainring, bike, surface);
        if (target <= 0) { Reset(); return 0; }

        double omega = Math.Clamp(cadence, 0, 170) * 2 * Math.PI / 60;
        double before = torqueRamp.TorqueNm, targetTorque = target / omega;
        double seconds = double.IsFinite(dt) ? Math.Clamp(dt, 0, 1) : 0;
        double configuredRate = double.IsFinite(torqueRiseNmPerSecond)
            ? Math.Clamp(torqueRiseNmPerSecond, 1, 12) : BikeDynamics.DefaultTorqueRisePerSecond;
        double terrainRate = Math.Min(TerrainTorqueRiseNmPerSecond, configuredRate);
        bool sameProfile = previousBike is not null && riderKg == previousRiderKg && difficulty == previousDifficulty
            && chainring == previousChainring && configuredRate == previousRate && surface == previousSurface
            && bike.BikeKg == previousBike.BikeKg && bike.WheelCircumferenceM == previousBike.WheelCircumferenceM
            && bike.LowCadenceAssist == previousBike.LowCadenceAssist
            && bike.Sprockets is not null && bike.Sprockets.SequenceEqual(previousBike.Sprockets);
        if (!sameProfile)
        {
            harderShiftAllowanceNm = 0; previousGear = null; previousBike = bike.Copy();
            previousRiderKg = riderKg; previousDifficulty = difficulty; previousChainring = chainring;
            previousRate = configuredRate; previousSurface = surface;
        }
        // Sensor cadence changes must not inherit a faster manual-shift budget.
        // Small measurement variation is tolerated; a >5 rpm step cancels it.
        bool cadenceJump = previousCadence.HasValue && Math.Abs(cadence - previousCadence.Value) > 5;
        previousCadence = cadence;
        if (cadenceJump) harderShiftAllowanceNm = 0;
        bool lowCadence = cadence < BikeDynamics.FullCadence(bike);
        bool easier = easierShift || previousGear.HasValue && gear < previousGear.Value;

        // An intentional upshift may use the configured ramp, but only for
        // the extra torque attributable to that gear at the current grade.
        // A finite allowance prevents one button press from bypassing the
        // gentler terrain response on every following climb.
        if (previousGear is { } oldGear && gear > oldGear && !easier && !lowCadence && !cadenceJump)
            harderShiftAllowanceNm += Math.Max(0, targetTorque - BikeDynamics.TargetTorque(
                grade, difficulty, oldGear, cadence, riderKg, chainring, bike, surface));
        previousGear = gear;
        if (easier || lowCadence || targetTorque < before) harderShiftAllowanceNm = 0;
        double extra = Math.Min(harderShiftAllowanceNm, Math.Max(0, configuredRate - terrainRate) * seconds);
        double rate = terrainRate + (seconds > 0 ? extra / seconds : 0);

        // Ordinary decreases are bounded at twice the terrain rate. Easier
        // gears, low-cadence assistance and zero targets always release promptly.
        double power = torqueRamp.NextPower(target, cadence, seconds, rate, !easier && !lowCadence);
        harderShiftAllowanceNm = Math.Max(0, harderShiftAllowanceNm - Math.Max(0, torqueRamp.TorqueNm - before - terrainRate * seconds));
        if (torqueRamp.TorqueNm >= targetTorque - 1e-9) harderShiftAllowanceNm = 0;
        return power;
    }
}
