using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace MTBIndoorBern;

internal sealed record TrailCorner(double Distance, double Limit, int Direction, string Surface, double Width)
{
    public double Start { get; init; } = Distance;
    public double End { get; init; } = Distance;
}
internal sealed record DescentStage(string Id, string Name, double Start, double End)
{
    // A method, not a serialized property: existing record identities keep the original Name.
    public string DisplayName() => Name == "Dentenberg · baixada del bosc" ? "Dentenberg · forest descent" : Name;
}
internal sealed class TrailPlan
{
    public TrailCorner[] Corners { get; }
    public DescentStage? Stage { get; }
    public string RecordKey { get; }
    private readonly List<(double From,double To,string Surface,double Width)> surfaces = [];
    private readonly double[] curvature;
    private readonly double length;
    private const double SampleSpacing = 2;
    public string SurfaceAt(double distance)=>surfaces.FirstOrDefault(s=>distance>=s.From&&distance<s.To).Surface??"gravel";
    private (string Kind,double Width) Surface(double distance)
    {
        var sample=surfaces.FirstOrDefault(s=>distance>=s.From&&distance<s.To);
        return (sample.Surface??"gravel",sample.Width>0?sample.Width:2);
    }
    private static double Grip(string surface,double width)
        => (surface switch { "asphalt" => .46, "leaves" => .25, _ => .33 }) * Math.Clamp(width/2,.8,1.1);
    public TrailPlan(Course course, string? routeFile = null)
    {
        length=course.Length;
        string appearance = routeFile is null ? "" : Path.Combine(Path.GetDirectoryName(routeFile)!, "appearance.json");
        if (File.Exists(appearance))
        {
            using var doc = JsonDocument.Parse(File.ReadAllText(appearance));
            foreach (var s in doc.RootElement.GetProperty("segments").EnumerateArray())
                surfaces.Add((s.GetProperty("from").GetDouble(), s.GetProperty("to").GetDouble(), s.GetProperty("surface").GetString()!, s.GetProperty("width").GetDouble()));
        }
        // Physics follows the same continuous centreline as the renderer. Average
        // signed curvature, not absolute polygon turns: alternating GPS jitter
        // cancels while a coherent bend/hairpin retains its direction and demand.
        // Unwrap through the renderer's fine heading steps. Comparing only two
        // endpoint tangents folds a turn beyond 180 degrees onto the other side.
        var road = course.RenderPoints; var roadDistances = road.Select(p => p.D).ToArray();
        var frames = road.Select(p => course.FrameAt(p.D)).ToArray(); var headings = new double[road.Length];
        static double Turn(RouteFrame a, RouteFrame b) => Math.Atan2(a.TangentZ * b.TangentX - a.TangentX * b.TangentZ,
            a.TangentX * b.TangentX + a.TangentZ * b.TangentZ);
        for (int i = 1; i < road.Length; i++) headings[i] = headings[i - 1] + Turn(frames[i - 1], frames[i]);
        double Heading(double d, RouteFrame frame)
        {
            int i = RouteGeometry.Segment(roadDistances, d);
            return headings[i] + Turn(frames[i], frame);
        }
        double LocalCurvature(double distance)
        {
            // Integrate heading over a short piece of the continuous curve.
            // Sampling a spline's one-sided second derivative exactly at every
            // source knot can alias small alternating errors into a false turn.
            double from=Math.Max(0,distance-3),to=Math.Min(length,distance+3);
            var a=course.FrameAt(from);var b=course.FrameAt(to);
            double angle=Heading(to,b)-Heading(from,a);
            double slope=(a.TangentY+b.TangentY)/2;
            double horizontal=course.MetresBetween(from,to)/Math.Sqrt(1+slope*slope);
            return horizontal>.001?angle/horizontal:0;
        }
        var raw=Enumerable.Range(0,(int)Math.Ceiling(length/SampleSpacing)+1)
            .Select(i=>LocalCurvature(Math.Min(length,i*SampleSpacing))).ToArray();
        curvature=new double[raw.Length];
        for(int i=0;i<raw.Length;i++)
        {
            double sum=0,weight=0;
            for(int offset=-3;offset<=3;offset++)
            {
                int at=Math.Clamp(i+offset,0,raw.Length-1);double w=4-Math.Abs(offset);
                sum+=(double.IsFinite(raw[at])?raw[at]:0)*w;weight+=w;
            }
            double k=sum/weight;curvature[i]=Math.Abs(k)<.0015?0:k;
        }
        // These intervals support anticipation/route metadata only. There is no
        // peak-speed zone: At(distance) always samples actual local curvature.
        var corners = new List<TrailCorner>();
        TrailCorner? candidate=null;
        for (int i = 0; i < curvature.Length; i++)
        {
            double distance=Math.Min(length,i*SampleSpacing);var contact=At(distance);
            if(contact is null||contact.Limit>=38/3.6||candidate is not null&&contact.Direction!=candidate.Direction)
            {
                if(candidate is not null&&candidate.End-candidate.Start>=4)corners.Add(candidate);
                candidate=null;
            }
            if(contact is null||contact.Limit>=38/3.6)continue;
            if(candidate is null)candidate=contact;
            else if(contact.Limit<candidate.Limit)candidate=contact with { Start=candidate.Start,End=distance };
            else candidate=candidate with { End=distance };
        }
        if(candidate is not null&&candidate.End-candidate.Start>=4)corners.Add(candidate);
        Corners = corners.ToArray();
        string handlingFile = routeFile is null ? "" : Path.Combine(Path.GetDirectoryName(routeFile)!, "handling.json");
        if (File.Exists(handlingFile))
        {
            using var doc = JsonDocument.Parse(File.ReadAllText(handlingFile));
            var s = doc.RootElement.GetProperty("descent");
            var stage = new DescentStage(s.GetProperty("id").GetString()!, s.GetProperty("name").GetString()!, s.GetProperty("start").GetDouble(), s.GetProperty("end").GetDouble());
            if (stage.Start < 0 || stage.End > course.Length || stage.End <= stage.Start + 100) throw new InvalidDataException("Invalid downhill section");
            Stage = stage;
        }
        string identity = JsonSerializer.Serialize(new { version = 3, course.Points, curvature, Corners, Stage });
        RecordKey = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(identity)))[..20];
    }
    public TrailCorner? At(double distance)
    {
        if(!double.IsFinite(distance))return null;
        double position=Math.Clamp(distance,0,length)/SampleSpacing;int index=Math.Min(curvature.Length-1,(int)position);
        double k=curvature[index]+(curvature[Math.Min(index+1,curvature.Length-1)]-curvature[index])*(position-index);
        if(Math.Abs(k)<.0015)return null;
        var surface=Surface(distance);
        // Unbounded speed here is deliberate: a nearly straight trail must not
        // inherit a synthetic 45 km/h corner threshold.
        return new(distance,Math.Sqrt(Grip(surface.Kind,surface.Width)*9.81/Math.Abs(k)),Math.Sign(k),surface.Kind,surface.Width);
    }
    public TrailCorner? Next(double distance, double range = 140) => Corners.FirstOrDefault(c => c.End >= distance && c.Start <= distance + range);
    public object Snapshot() => new { type = "trail", corners = Corners.Select(c => new { distance = c.Distance, limit = c.Limit * 3.6, direction = c.Direction, surface = c.Surface, width = c.Width }),
        // Keep the stored stage name in RecordKey so an English UI preserves existing records.
        stage = Stage is null ? null : new { name = Stage.DisplayName(), start = Stage.Start, end = Stage.End } };
}

internal sealed class TrailHandling
{
    public double Brake { get; private set; }
    public double FrontBrake { get; private set; }
    public double RearBrake { get; private set; }
    public double FrontSlip { get; private set; }
    public double RearSlip { get; private set; }
    public double Slip { get; private set; }
    public double Recovery { get; private set; }
    public long CrashSequence { get; private set; }
    public string? CrashKind { get; private set; }
    public int OffTracks { get; private set; }
    public int Side { get; private set; } = 1;
    private double frontLockSeconds;
    private bool frontCrashLatched;
    private bool frontLowObserved;
    private double frontLowPressure,lastFrontInput,secondsSinceLow=double.PositiveInfinity;
    // Gameplay thresholds, not measured tyre grip or real-world braking advice.
    internal const double FrontLockThreshold = .90, FrontLockMinimumSpeed = 4, FrontLockDuration = .25, RecoverySeconds = 3;
    internal const double FrontGrabHigh = .85, FrontGrabRise = .65, FrontGrabWindow = .18;
    internal static double Pressure(double value) => double.IsFinite(value) ? Math.Clamp(value, 0, 1) : 0;
    private static double Approach(double value, double target, double dt, double rise = 5, double fall = 9)
        => target > value ? Math.Min(target, value + rise * dt) : Math.Max(target, value - fall * dt);
    public void Reset() { Release(); OffTracks = 0; Side = 1; }
    public void Release()
    {
        Brake = FrontBrake = RearBrake = FrontSlip = RearSlip = Slip = Recovery = frontLockSeconds = 0;
        frontCrashLatched = false; CrashKind = null;
        frontLowObserved=false;frontLowPressure=lastFrontInput=0;secondsSinceLow=double.PositiveInfinity;
        // Keep the event sequence monotonic; presentation epochs suppress replay.
    }
    private bool UpdatePressure(bool pressed, double front, double rear, double dt)
    {
        if(dt<=0)return false;
        FrontBrake = Approach(FrontBrake, Math.Max(pressed ? 1 : 0, front), dt);
        RearBrake = Approach(RearBrake, Math.Max(pressed ? 1 : 0, rear), dt);
        Brake = Math.Max(FrontBrake, RearBrake);
        if (front <= .1) frontCrashLatched = false;
        secondsSinceLow+=dt;
        if(front<=.2){frontLowObserved=true;frontLowPressure=front;secondsSinceLow=0;}
        // This compares actual lever inputs, not the software pressure ramp.
        // A held high input on initialisation is not an invented sudden squeeze.
        bool grabbed=frontLowObserved&&lastFrontInput<FrontGrabHigh&&front>=FrontGrabHigh&&
            front-frontLowPressure>=FrontGrabRise&&secondsSinceLow<=FrontGrabWindow;
        lastFrontInput=front;return grabbed;
    }
    private bool Recover(double dt)
    {
        if (Recovery <= 0) return false;
        Recovery = Math.Max(0, Recovery - dt);
        Slip = FrontSlip = RearSlip = frontLockSeconds = 0;
        if (Recovery == 0) CrashKind = null;
        return true;
    }
    private void Crash(string kind)
    {
        Recovery = RecoverySeconds; OffTracks++; CrashSequence++; CrashKind = kind;
        frontLockSeconds = 0;
    }
    private double ApplyBrakes(double speed, double front, double rear, double dt,bool grabbed)
    {
        // Only proportional lever input can lock a wheel. Click/Space is the
        // assisted balanced fallback and retains the previous 5.5 m/s² stop.
        double rearTarget = speed >= 2 ? Math.Clamp((rear - .70) / .30, 0, 1) * Math.Clamp((speed - 1) / 3, 0, 1) : 0;
        RearSlip = Approach(RearSlip, rearTarget, dt, 4, 6);
        if(grabbed&&!frontCrashLatched&&speed>=FrontLockMinimumSpeed)
        {
            frontCrashLatched=true;FrontSlip=1;Crash("brake-grab");return 0;
        }
        bool frontLocked = !frontCrashLatched && front >= FrontLockThreshold && FrontBrake >= FrontLockThreshold-1e-9 && speed >= FrontLockMinimumSpeed;
        frontLockSeconds = frontLocked ? frontLockSeconds + dt : 0;
        FrontSlip = frontLocked ? Math.Clamp(frontLockSeconds / FrontLockDuration, 0, 1) : Approach(FrontSlip, 0, dt, 5, 8);
        if (frontLockSeconds + 1e-9 >= FrontLockDuration)
        {
            frontCrashLatched = true; FrontSlip = 1; Crash("front-lock"); return 0;
        }
        return Math.Max(0, speed - (3.85 * FrontBrake + 1.65 * RearBrake * (1 - .30 * RearSlip)) * dt);
    }
    public double Step(double speed, double watts, double grade, double weight, bool pressed, TrailCorner? corner, double distance, double dt, BikeProfile? bike=null, string surface="gravel", double frontBrake=0, double rearBrake=0)
    {
        dt = double.IsFinite(dt) ? Math.Clamp(dt, 0, .25) : 0;
        frontBrake = Pressure(frontBrake); rearBrake = Pressure(rearBrake);
        if(dt<=0)return double.IsFinite(speed)?Math.Max(0,speed):0;
        bool grabbed=UpdatePressure(pressed, frontBrake, rearBrake, dt);
        if (Recover(dt)) return 0;
        speed = ApplyBrakes(BikeDynamics.Speed(speed, watts, grade, weight, dt,bike??new(),surface), frontBrake, rearBrake, dt,grabbed);
        if (Recovery > 0) return 0;
        // Lateral demand is v²|curvature| / (mu*g). The local contact's Limit
        // encodes sqrt(mu*g/|curvature|), with no arbitrary speed cap or zone.
        // Longitudinal braking shares grip; a locked rear tyre loses lateral
        // support only where the path is actually turning.
        double longitudinal=.35*FrontBrake+.15*RearBrake;
        double available=Math.Sqrt(Math.Max(.1,1-longitudinal*longitudinal))*(1-.45*RearSlip);
        double demand=corner is { Limit: > 0 }&&double.IsFinite(corner.Limit)?Math.Pow(speed/corner.Limit,2)/available:0;
        double excess=Math.Max(0,demand-1.06);
        Slip = Math.Clamp(Slip + (excess > 0 ? Math.Min(4,excess)/.55 : -1.8) * dt, 0, 1);
        if (excess > 0)
        {
            Side = corner!.Direction == 0 ? 1 : -corner.Direction;
            speed = Math.Max(0, speed - Math.Min(2, excess * .7) * dt);
            if (Slip >= 1) { Crash("corner"); return 0; }
        }
        return speed;
    }
    public double StepDemo(double speed, bool pressed, double frontBrake, double rearBrake, double dt)
    {
        dt = double.IsFinite(dt) ? Math.Clamp(dt, 0, .25) : 0;
        frontBrake = Pressure(frontBrake); rearBrake = Pressure(rearBrake);
        if(dt<=0)return double.IsFinite(speed)?Math.Max(0,speed):0;
        bool grabbed=UpdatePressure(pressed, frontBrake, rearBrake, dt);
        if (Recover(dt)) return 0;
        Slip = 0;
        // Exploration acceleration changes distance only. Wheel-lock thresholds
        // and audio always use this capped physical speed, never demo ×8 speed.
        speed = Brake == 0 ? 6.2 : double.IsFinite(speed) ? Math.Clamp(speed, 0, 6.2) : 0;
        return ApplyBrakes(speed, frontBrake, rearBrake, dt,grabbed);
    }
}

internal sealed class PersonalRecords
{
    private readonly string? file;
    private Dictionary<string, double> times = [];
    public string? Warning { get; private set; }
    public PersonalRecords(string? file)
    {
        this.file = file;
        try { if (file is not null && File.Exists(file)) times = JsonSerializer.Deserialize<Dictionary<string, double>>(File.ReadAllText(file)) ?? []; }
        catch { Warning = "Could not read local records."; }
    }
    public double? Best(string key) => times.TryGetValue(key, out double t) && double.IsFinite(t) && t > 0 ? t : null;
    public bool Submit(string key, double seconds)
    {
        if (!double.IsFinite(seconds) || seconds <= 0 || (Best(key) is double best && seconds >= best)) return false;
        times[key] = seconds;
        try { if (file is not null) { File.WriteAllText(file + ".tmp", JsonSerializer.Serialize(times)); File.Move(file + ".tmp", file, true); } }
        catch { Warning = "Session record only; could not save it to disk."; }
        return true;
    }
}

internal sealed class DescentTimer
{
    private readonly DescentStage? stage;
    private readonly PersonalRecords records;
    private readonly string key;
    public string Status { get; private set; } = "waiting";
    public double Seconds { get; private set; }
    public bool Eligible { get; private set; }
    public bool NewBest { get; private set; }
    public bool Partial { get; private set; }
    private int initialOffTracks;
    public double? Best => records.Best(key);
    public DescentTimer(TrailPlan plan, PersonalRecords records) { stage = plan.Stage; key = plan.RecordKey; this.records = records; }
    public void Reset() { Status = "waiting"; Seconds = 0; Eligible = NewBest = Partial = false; initialOffTracks = 0; }
    // A positioned start has not crossed the timing gate, so it can never set a record.
    public void ResetAt(double distance)
    {
        Reset();
        if(stage is null||!double.IsFinite(distance)||distance<stage.Start)return;
        if(distance>=stage.End){Status="passed";return;}
        Status="running";Partial=true;
    }
    public void Invalidate() { Eligible = false; }
    public void Tick(double from, double to, double dt, bool live, int offTracks = 0)
    {
        if (stage is null || Status is "finished" or "passed") return;
        double fraction = 1;
        if (Status == "waiting")
        {
            if (from >= stage.Start || to < stage.Start) return;
            Status = "running"; Eligible = live;
            initialOffTracks = offTracks;
            fraction = (to - stage.Start) / Math.Max(.000001, to - from);
        }
        if (Status != "running") return;
        if (!live || Partial) Eligible = false;
        if (to >= stage.End)
        {
            fraction -= Math.Clamp((to - stage.End) / Math.Max(.000001, to - from), 0, 1);
            Seconds += dt * Math.Max(0, fraction); Status = "finished";
            if (Eligible) NewBest = records.Submit(key, Seconds);
        }
        else Seconds += dt * fraction;
    }
    public object Snapshot(double distance, int offTracks) => new { name = stage?.DisplayName(), status = Status, seconds = Seconds, eligible = Eligible, newBest = NewBest, best = Best, partial=Partial,
        remaining = stage is null ? 0 : Math.Max(0, (Status == "waiting" ? stage.Start : stage.End) - distance), offTracks = Status == "waiting" ? 0 : Math.Max(0, offTracks - initialOffTracks), warning = records.Warning };
}
