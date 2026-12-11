namespace MTBIndoorBern;

internal static class TrainerLoadTests
{
    private static void Check(bool condition, string message) { if (!condition) throw new Exception(message); }
    private static void Near(double actual, double expected, double tolerance, string message) => Check(Math.Abs(actual - expected) <= tolerance, message);

    private static Course MakeCourse(double[] grades, bool switchbacks = false)
    {
        var points = new RoutePoint[grades.Length + 1];
        double height = 0;
        for (int i = 0; i <= grades.Length; i++)
        {
            points[i] = new RoutePoint { D = i * 5, X = switchbacks ? (i % 2) * 5 : i * 5,
                Y = height, Alt = height + 500, Grade = grades[Math.Min(i, grades.Length - 1)] };
            if (i < grades.Length) height += grades[i] * .05;
        }
        return new Course { Length = grades.Length * 5, Points = points };
    }

    public static void Verify()
    {
        var steepCourse = MakeCourse(Enumerable.Repeat(20d, 60).ToArray());
        var steep = new TrainerLoad(steepCourse);
        foreach (double distance in new double[] { -100, 0, 3, 100, 297, 300, 400 })
            Near(steep.GradeAt(distance), 20, 1e-10, "Sustained steep terrain and truncated endpoints retain their grade");
        var winding = new Course { Length = 100, Points = Enumerable.Range(0, 51).Select(i => {
            double d = i * 2d, radius = 100 / (2 * Math.PI), angle = d / radius;
            return new RoutePoint { D = d, X = radius * Math.Sin(angle), Z = radius * Math.Cos(angle), Y = d * .2, Alt = 500 + d * .2, Grade = 20 };
        }).ToArray() };
        Near(new TrainerLoad(winding).GradeAt(50), 20, .6,
            "A winding climb must use the rendered road length, not its endpoint chord");

        var noisyCourse = MakeCourse(Enumerable.Range(0, 80).Select(i => i % 2 == 0 ? 4d : 12).ToArray());
        var noise = new TrainerLoad(noisyCourse);
        for (double distance = 25; distance <= 375; distance += .5)
            Near(noise.GradeAt(distance), 8, 1e-10, "Five-metre elevation oscillations average to their sustained climb");
        // The first/last spline segment uses a one-sided endpoint derivative;
        // its visible slope blends into the repeating interior without overshoot.
        foreach (double start in new double[] { 20, 375 })
            for (double distance = start; distance <= start + 5; distance += .5)
                Near(noise.GradeAt(distance), 8, .2, "Endpoint spline blending preserves the sustained climb within 0.2 percentage points");
        Near(noise.GradeAt(100 - .0001), noise.GradeAt(100 + .0001), .0001,
            "Trainer grade stays continuous at a source vertex");
        Near(noisyCourse.At(100 - .0001).Grade, noisyCourse.At(100 + .0001).Grade, .01,
            "Local road/display/physics grade is continuous across an elevation vertex");
        Near(noisyCourse.Points[20].Y, 8, 1e-10, "Trainer filtering must not mutate rendered elevation");
        Near(noisyCourse.Points[20].Alt, 508, 1e-10, "Trainer filtering must not mutate altitude");
        Check(noise.GradeAt(double.NaN) == 0 && noise.GradeAt(double.PositiveInfinity) == 0,
            "Invalid distance cannot request an arbitrary incline");

        var bike = new BikeProfile();
        const double rate = 5.25, cadence = 70;
        double omega = cadence * 2 * Math.PI / 60;
        var ramp = new TorqueRamp();
        ramp.Reset(40);
        ramp.NextPower(10 * omega, cadence, .5, rate, true);
        Near(ramp.TorqueNm, 40 - rate, 1e-10, "Normal reductions are bounded at twice the configured rise rate");
        ramp.NextPower(60 * omega, cadence, .5, rate, true);
        Near(ramp.TorqueNm, 40 - rate / 2, 1e-10, "Configured rise rate is preserved");
        ramp.Reset(40);
        Near(ramp.NextPower(10 * omega, cadence, .1, rate), 10 * omega, 1e-10,
            "Calibration/default ramp retains immediate reductions");
        ramp.Reset(40);
        Check(ramp.NextPower(0, cadence, 0, rate, true) == 0 && ramp.TorqueNm == 0,
            "Zero power releases even when smoothing is enabled and no time has elapsed");

        double Power(TrainerLoad load, double distance, int gear = 6, double rpm = cadence, double dt = 1, bool easier = false) =>
            load.NextPower(distance, 1, gear, rpm, 75, 32, bike, "asphalt", dt, rate, easier);
        void Settle(TrainerLoad load, double distance) { for (int i = 0; i < 100; i++) Power(load, distance); }
        Settle(steep, 100);
        Near(Power(steep, 100, gear: 1, dt: .01, easier: true),
            BikeDynamics.TargetPower(20, 1, 1, cadence, 75, 32, bike, "asphalt"), 1e-8,
            "An easier gear bypasses the slower terrain release");
        Settle(steep, 100);
        Near(Power(steep, 100, rpm: 35, dt: .01),
            BikeDynamics.TargetPower(20, 1, 6, 35, 75, 32, bike, "asphalt"), 1e-8,
            "Low-cadence assistance must release immediately");
        foreach (double rpm in new double[] { 0, 30, double.NaN })
        {
            Settle(steep, 100);
            Check(Power(steep, 100, rpm: rpm, dt: 0) == 0 && steep.TorqueNm == 0,
                "Stopped or invalid cadence leaves no retained load");
            Power(steep, 100, dt: 1);
            Near(steep.TorqueNm, TrainerLoad.TerrainTorqueRiseNmPerSecond, 1e-10, "Restart after release uses the comfort cap from zero");
        }
        Settle(steep, 100);
        steep.Reset(); Power(steep, 100, dt: .2);
        Near(steep.TorqueNm, TrainerLoad.TerrainTorqueRiseNmPerSecond * .2, 1e-10, "Session stop/reset removes all retained torque");
        steep.Reset(); Power(steep, 100, dt: 100);
        Near(steep.TorqueNm, TrainerLoad.TerrainTorqueRiseNmPerSecond, 1e-10, "A scheduling stall cannot create a large command jump");

        var crest = new TrainerLoad(MakeCourse(Enumerable.Repeat(18d, 30).Concat(Enumerable.Repeat(-18d, 30)).ToArray()));
        Settle(crest, 100);
        Check(Power(crest, 250, dt: 0) == 0 && crest.TorqueNm == 0,
            "A downhill zero-load target cannot retain uphill resistance");
        VerifyComfort();
    }

    private static void VerifyComfort()
    {
        var bike = new BikeProfile();
        var course = MakeCourse(Enumerable.Repeat(5d, 40).Concat(Enumerable.Repeat(20d, 40)).ToArray());
        const double rpm = 65, configuredRate = 5.36, dt = .1;
        double Power(TrainerLoad load, double distance, int gear = 1, double cadence = rpm,
            double seconds = dt, double rate = configuredRate, double weight = 75, bool easier = false) =>
            load.NextPower(distance, 1, gear, cadence, weight, 32, bike, "gravel", seconds, rate, easier);
        void Settle(TrainerLoad load, double distance, int gear = 1)
        { for (int i = 0; i < 1500; i++) Power(load, distance, gear); }
        var load = new TrainerLoad(course);
        Settle(load, 100);
        Near(Power(load, 100), BikeDynamics.TargetPower(5, 1, 1, rpm, 75, 32, bike), 1e-8,
            "Comfort ramp preserves the steady-state climb load");
        double before = load.TorqueNm;
        Power(load, 300);
        Near(load.TorqueNm - before, 2 * dt, 1e-10,
            "A faster calibrated response cannot bypass the automatic terrain rise cap");
        Settle(load, 300);
        Near(Power(load, 300), BikeDynamics.TargetPower(20, 1, 1, rpm, 75, 32, bike), 1e-8,
            "A sustained steep climb reaches its full original resistance");
        before = load.TorqueNm; Power(load, 100);
        Near(before - load.TorqueNm, 4 * dt, 1e-10, "Ordinary terrain reductions are bounded at 4 Nm/s");

        var slower = new TrainerLoad(course);
        Power(slower, 300, rate: 1.5);
        Near(slower.TorqueNm, 1.5 * dt, 1e-10, "A slower configured rise remains the upper bound");
        var fine = new TrainerLoad(course); var coarse = new TrainerLoad(course);
        for (int i = 0; i < 40; i++) Power(fine, 300);
        for (int i = 0; i < 4; i++) Power(coarse, 300, seconds: 1);
        Near(fine.TorqueNm, coarse.TorqueNm, 1e-9, "Automatic rise is independent of command frequency");

        // Manual upshifts may use the measured response, but that allowance is
        // bounded to the shift and disappears after settling, release or reset.
        var shifted = new TrainerLoad(course); Settle(shifted, 100);
        before = shifted.TorqueNm; Power(shifted, 100, gear: 2);
        Near(shifted.TorqueNm - before, configuredRate * dt, 1e-8,
            "An intentional harder gear retains the configured response");
        Settle(shifted, 100, 2); before = shifted.TorqueNm; Power(shifted, 300, gear: 2);
        Near(shifted.TorqueNm - before, 2 * dt, 1e-8,
            "A completed upshift cannot leave a faster terrain ramp enabled");
        void PendingShift()
        { shifted.Reset(); Settle(shifted, 100); Power(shifted, 100, gear: 3); }
        PendingShift(); before = shifted.TorqueNm; Power(shifted, 300, gear: 3, cadence: rpm + 10);
        Check(shifted.TorqueNm - before <= 2 * dt + 1e-8, "A cadence step cannot reuse a manual-upshift allowance");
        PendingShift(); before = shifted.TorqueNm; Power(shifted, 300, gear: 3, weight: 90);
        Check(shifted.TorqueNm - before <= 2 * dt + 1e-8, "A changed bike/rider profile cannot reuse an upshift allowance");
        PendingShift(); shifted.Reset(); Power(shifted, 300, gear: 3);
        Near(shifted.TorqueNm, 2 * dt, 1e-8, "Pause or stale-data reset discards the faster shift allowance");
        Settle(shifted, 300, 3);
        Near(Power(shifted, 300, gear: 1, seconds: 0), BikeDynamics.TargetPower(20, 1, 1, rpm, 75, 32, bike), 1e-8,
            "Detected easier gear releases immediately even if the explicit flag is absent");
        before = shifted.TorqueNm; Power(shifted, 300, cadence: 35, seconds: 0);
        Check(shifted.TorqueNm < before, "Low-cadence assistance releases even with a zero time step");
        Check(Power(shifted, 300, cadence: double.NaN) == 0 && shifted.TorqueNm == 0,
            "Invalid/stale cadence releases all stored response state");
        Power(shifted, 300); Check(Power(shifted, double.NaN) == 0 && shifted.TorqueNm == 0,
            "Invalid position releases instead of inventing a flat-road target");
        shifted.Reset(); Power(shifted, 300, seconds: 100);
        Near(shifted.TorqueNm, 2, 1e-8, "A long delayed tick cannot catch up a large torque increase");
        before = shifted.TorqueNm; Power(shifted, 300, seconds: double.NaN);
        Near(shifted.TorqueNm, before, 1e-8, "An invalid time step cannot add torque");

        var roller = new TrainerLoad(MakeCourse(Enumerable.Repeat(0d, 30).Concat(Enumerable.Repeat(22d, 8))
            .Concat(Enumerable.Repeat(-22d, 8)).Concat(Enumerable.Repeat(10d, 40)).ToArray()));
        bool reachedDownhill = false;
        for (double d = 100; d < 300; d += .6)
        {
            before = roller.TorqueNm; Power(roller, d, gear: 4);
            Check(roller.TorqueNm - before <= 2 * dt + 1e-8, "Rapid roller cannot create an automatic torque step");
            if (BikeDynamics.TargetPower(roller.GradeAt(d), 1, 4, rpm, 75, 32, bike) == 0)
            { reachedDownhill = true; Near(roller.TorqueNm, 0, 1e-8, "Roller descent releases without carrying climb resistance"); }
        }
        Check(reachedDownhill, "Roller fixture must exercise zero-load downhill release");
    }

    // Counterfactual, fixed-gear diagnostics, not a replay of an actual rider:
    // old activities did not store selected gear or trainer target commands.
    public static object VerifyEiger(Course course, Func<double, string>? surfaceAt = null)
    {
        var results = new List<object>(); var bike = new BikeProfile();
        const double cadence = 65, dt = .1, speed = 6, oldRate = 5.36;
        double omega = cadence * 2 * Math.PI / 60;
        string surfaceModel = surfaceAt is null ? "Uniform asphalt" : "Course appearance surfaces";
        surfaceAt ??= _ => "asphalt";
        foreach (int gear in new[] { 1, 4, 8, 12 })
        {
            var comfort = new TrainerLoad(course); var oldRamp = new TorqueRamp();
            double distance = 0, beforeRise = 0, afterRise = 0, maxBefore = 0, maxAfter = 0;
            double earlyBeforeRise = 0, earlyAfterRise = 0, earlyMaxBefore = 0, earlyMaxAfter = 0;
            var samples = new List<object>(); int index = 0, zeroTargetSamples = 0;
            while (distance < course.Length)
            {
                string surface = surfaceAt(distance);
                double grade = comfort.GradeAt(distance);
                double target = BikeDynamics.TargetPower(grade, 1, gear, cadence, 75, 32, bike, surface);
                double previousBefore = oldRamp.TorqueNm, previousAfter = comfort.TorqueNm;
                double oldPower = oldRamp.NextPower(target, cadence, dt, oldRate, true);
                double newPower = comfort.NextPower(distance, 1, gear, cadence, 75, 32, bike, surface, dt, oldRate);
                double oldRise = (oldRamp.TorqueNm - previousBefore) * omega / dt;
                double newRise = (comfort.TorqueNm - previousAfter) * omega / dt;
                beforeRise = Math.Max(beforeRise, oldRise); afterRise = Math.Max(afterRise, newRise);
                maxBefore = Math.Max(maxBefore, oldPower); maxAfter = Math.Max(maxAfter, newPower);
                Check(comfort.TorqueNm - previousAfter <= 2 * dt + 1e-8, "Eiger automatic rise must respect the comfort cap");
                if (target == 0) { zeroTargetSamples++; Near(newPower, 0, 1e-8, "Eiger downhill zero target releases immediately"); }
                if (distance < 1200)
                {
                    earlyBeforeRise = Math.Max(earlyBeforeRise, oldRise); earlyAfterRise = Math.Max(earlyAfterRise, newRise);
                    earlyMaxBefore = Math.Max(earlyMaxBefore, oldPower); earlyMaxAfter = Math.Max(earlyMaxAfter, newPower);
                    if (index % 10 == 0) samples.Add(new { distanceM = distance, gradePercent = grade, surface,
                        originalTargetWatts = target, previousCommandWatts = oldPower, comfortCommandWatts = newPower });
                }
                index++;
                double nextDistance = course.Advance(distance, speed * dt);
                Check(nextDistance > distance, "Eiger diagnostic must advance through the entire route");
                distance = nextDistance;
            }
            Check(beforeRise > 20 && afterRise < beforeRise * .45, "Eiger diagnostic must demonstrate a material reduction in maximum automatic command rise");
            Check(zeroTargetSamples > 0, "Whole Eiger traversal must exercise downhill zero-load release");
            results.Add(new { gear, speedMps = speed, cadenceRpm = cadence, maximumBeforeRiseWattsPerSecond = beforeRise,
                maximumAfterRiseWattsPerSecond = afterRise, maximumBeforeCommandWatts = maxBefore, maximumAfterCommandWatts = maxAfter,
                wholeCourse = new { sourceLengthMetres = course.Length, commandSteps = index, zeroTargetSamples, reachedEnd = distance >= course.Length },
                first1200m = new { maximumBeforeRiseWattsPerSecond = earlyBeforeRise, maximumAfterRiseWattsPerSecond = earlyAfterRise,
                    maximumBeforeCommandWatts = earlyMaxBefore, maximumAfterCommandWatts = earlyMaxAfter }, samples });
        }
        return new { method = "Synthetic fixed-gear traversal of the entire Eiger course; detailed samples from the first 1.2 km only. 75 kg rider and default bike, physical travel at 6 m/s, 65 rpm, 0.1 s command interval. No Bluetooth and no claim about the rider's actual selected gear or physical trainer response.", surfaceModel, results };
    }

    public static void VerifyGurten(Course course)
    {
        var load = new TrainerLoad(course);
        var rawJumps = new List<double>(); var filteredJumps = new List<double>();
        double rawPeak = 0, filteredPeak = 0;
        // The public Gurten route's road climb ends around 4.14 km.
        for (int i = 0; i < course.Points.Length - 1 && course.Points[i + 1].D <= 4138; i++)
        {
            var a = course.Points[i]; var b = course.Points[i + 1];
            double grade = load.GradeAt(a.D);
            rawJumps.Add(Math.Abs(b.Grade - a.Grade));
            filteredJumps.Add(Math.Abs(load.GradeAt(b.D) - grade));
            rawPeak = Math.Max(rawPeak, a.Grade); filteredPeak = Math.Max(filteredPeak, grade);
        }
        Check(rawJumps.Count > 500, "Gurten regression requires the full public climb");
        rawJumps.Sort(); filteredJumps.Sort(); int percentile = (int)(rawJumps.Count * .95);
        Check(filteredJumps[percentile] < rawJumps[percentile] * .8 && filteredJumps[^1] < rawJumps[^1] * .6,
            "Gurten terrain sampling must reduce short-distance grade jumps");
        Check(filteredPeak > 20 && filteredPeak > rawPeak * .85,
            "Gurten smoothing must preserve its genuinely steep climbing sections");
    }
}
