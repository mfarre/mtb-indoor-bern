using System.Text.Json;

namespace MTBIndoorBern;

internal static class RouteGeometryTests
{
    private static void Check(bool value, string message) { if (!value) throw new Exception("Route geometry: " + message); }
    private static void Near(double actual, double expected, double tolerance, string message) => Check(Math.Abs(actual - expected) <= tolerance, message + $" ({actual} vs {expected})");
    private static RoutePoint Point(double d, double? x = null, double z = 0, double? y = null) => new() { D = d, X = x ?? d, Z = z, Y = y ?? d * .1, Alt = 500 + (y ?? d * .1), Grade = 10 };
    public static void Verify(string? fixtureFile = null)
    {
        var course = new Course { Length = 200, Points = [Point(0), Point(200)] };
        for (double d = 0; d <= 200; d += .37) { var f = course.FrameAt(d); Near(f.Point.X, d, 1e-8, "straight distance"); Near(f.Point.Grade, 10, 1e-8, "constant visible grade"); Near(f.SignedCurvature, 0, 1e-8, "straight has no corners"); }
        Near(course.Advance(50, 10), 50 + 10 / Math.Sqrt(1.01), 1e-8, "physical metres account for slope");
        Near(course.MetresBetween(50, course.Advance(50, 10)), 10, 1e-8, "physical arc round trip");
        Check(course.Advance(198, 10) == 200 && course.Advance(1, -10) == 0 && course.Advance(50, 0) == 50, "advance clamps and zero does not seek");
        Check(course.Points.Length == 2 && course.RenderPoints.Length > 2, "source and dense render samples remain distinct");
        var uneven = new Course { Length = 200, Points = new double[] { 0, .13, 1, 17.8, 18, 52.6, 99, 100, 199.8, 200 }.Select(d => Point(d)).ToArray() };
        for (double d = 0; d <= 200; d += 1.7) Near(uneven.At(d).X, course.At(d).X, 1e-8, "nonuniform density cannot bend a straight line");
        var noisy = new Course { Length = 200, Points = Enumerable.Range(0, 41).Select(i => Point(i * 5, i is 0 or 40 ? 0 : i % 2 == 1 ? .4 : -.4, i * 5, 0)).ToArray() };
        for (double d = 10; d <= 190; d += .1) Check(Math.Abs(noisy.At(d).X) < .16, "alternating sub-metre GPS noise is attenuated");
        const double radius = 8; double length = Math.PI * radius; var ds = new List<double>(); for (double d = 0; d < length; d++) ds.Add(d); ds.Add(length);
        var bend = new Course { Length = length, Points = ds.Select(d => Point(d, radius * (1 - Math.Cos(d / radius)), radius * Math.Sin(d / radius), d * .05)).ToArray() };
        int curved = 0; for (double d = 2; d < length - 2; d += .2) if (bend.FrameAt(d).SignedCurvature > .06) curved++;
        Check(curved > 50, "real tight hairpins retain coherent signed curvature");
        var subdivided = new List<RoutePoint>();
        for (int i = 0; i < bend.Points.Length - 1; i++) { var a = bend.Points[i]; var b = bend.Points[i + 1]; subdivided.Add(a); subdivided.Add(new() { D = a.D + (b.D - a.D) * .37, X = a.X + (b.X - a.X) * .37, Y = a.Y + (b.Y - a.Y) * .37, Z = a.Z + (b.Z - a.Z) * .37, Alt = a.Alt + (b.Alt - a.Alt) * .37, Grade = 10 }); }
        subdivided.Add(bend.Points[^1]); var sameBend = new Course { Length = length, Points = subdivided.ToArray() };
        for (double d = 0; d < length; d += .07) { var a = bend.FrameAt(d); var b = sameBend.FrameAt(d); Near(a.Point.X, b.Point.X, 1e-8, "redundant curved samples preserve position"); Near(a.TangentX, b.TangentX, 1e-8, "redundant curved samples preserve heading"); Near(a.TangentZ, b.TangentZ, 1e-8, "sampling density cannot invent steering"); }
        foreach (var p in bend.Points) { var q = bend.At(p.D); Check(Math.Sqrt(Math.Pow(q.X - p.X, 2) + Math.Pow(q.Z - p.Z, 2)) <= .6, "bounded horizontal shift"); Near(q.Alt, p.Alt, 1e-8, "source elevation preserved"); }
        foreach (double d in new double[] { 1, 5, 8, 13, 19, 22 }) { var a = bend.FrameAt(d - 1e-7); var b = bend.FrameAt(d + 1e-7); Check(Math.Abs(a.TangentX - b.TangentX) + Math.Abs(a.TangentZ - b.TangentZ) < .0001, "continuous tangent at vertex"); }
        double angle = 71.65 * Math.PI / 180, previousHeading = 0;
        var corner = new Course { Length = 9, Points = [Point(0, 0, 0, 0), Point(5, 0, 5, 1), Point(9, 3.8 * Math.Sin(angle), 5 + 3.8 * Math.Cos(angle), 2)] };
        for (double d = 0; d <= 9; d += .005)
        {
            var f = corner.FrameAt(d); double heading = Math.Atan2(f.TangentX, f.TangentZ);
            Check(heading >= previousHeading - 1e-9 && heading <= angle + 1e-9, "sparse tight corner never countersteers or overshoots");
            Check(f.SignedCurvature >= -1e-9 && f.SignedCurvature < .35 && f.HorizontalScale > .65, "finite-radius fillet without a vanishing-speed cusp"); previousHeading = heading;
        }
        var turnaround = new Course { Length = 20, Points = [Point(0, 0, 0, 0), Point(10, 0, 10, 1), Point(20, .001, 0, 2)] };
        for (double d = 0; d < 20; d += .005) { var f = turnaround.FrameAt(d); Check(double.IsFinite(f.SignedCurvature) && Math.Abs(f.SignedCurvature) <= 1.251 && f.HorizontalScale > .65, "near reversal is an explicit finite-radius turnaround"); }
        Near(turnaround.At(10).X, 0, 1e-8, "turnaround retains source anchor X"); Near(turnaround.At(10).Z, 10, 1e-8, "turnaround retains source anchor Z");
        foreach (var route in new[] { corner, turnaround })
        {
            foreach (var p in route.Points) Near(route.At(p.D).Y, p.Y, 1e-8, "fillets retain every source elevation anchor");
            for (int i = 1; i < route.RenderPoints.Length; i++)
            {
                var a = route.FrameAt(route.RenderPoints[i - 1].D); var b = route.FrameAt(route.RenderPoints[i].D);
                Check(Math.Abs(Math.Atan2(a.TangentZ * b.TangentX - a.TangentX * b.TangentZ, a.TangentX * b.TangentX + a.TangentZ * b.TangentZ)) <= Math.PI / 36 + 1e-8, "road resolves curve headings at five degrees or finer");
            }
        }
        var hills = new Course { Length = 60, Points = [Point(0, 0, 0, 0), Point(13.7, 13.7, 0, 3), Point(31.2, 31.2, 0, -1), Point(60, 60, 0, 2)] };
        foreach (var p in hills.Points) Near(hills.At(p.D).Y, p.Y, 1e-8, "all elevation extrema remain anchored");
        for (double d = .01; d < 60; d += .1) { var p = hills.At(d); Check(p.Y >= -1 && p.Y <= 3, "no elevation overshoot"); var a = hills.At(d - .00001); var b = hills.At(d + .00001); Near(p.Grade, 100 * (b.Y - a.Y) / Math.Sqrt(Math.Pow(b.X - a.X, 2) + Math.Pow(b.Z - a.Z, 2)), 1e-5, "physics grade is visible tangent grade"); }
        course.Points = [Point(0, 0, 0, 0), Point(200, 200, 0, 40)]; Near(course.At(100).Grade, 20, 1e-8, "replacing source array invalidates cached geometry");
        fixtureFile ??= Path.Combine(AppContext.BaseDirectory, "Scene", "route-parity-fixture.json");
        using var fixture = JsonDocument.Parse(File.ReadAllText(fixtureFile));
        var cases = new List<JsonElement> { fixture.RootElement };
        if (fixture.RootElement.TryGetProperty("additionalCases", out var extra)) cases.AddRange(extra.EnumerateArray());
        foreach (var testCase in cases)
        {
        var input = JsonSerializer.Deserialize<Course>(testCase.GetProperty("course").GetRawText(), new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
        foreach (var item in testCase.GetProperty("samples").EnumerateArray())
        {
            double d = item.GetProperty("distance").GetDouble(); var f = input.FrameAt(d);
            double[] actual = [f.Point.X, f.Point.Y, f.Point.Z, f.Point.Alt, f.Point.Grade, f.TangentX, f.TangentY, f.TangentZ, f.SignedCurvature, f.HorizontalScale, f.SpatialScale, input.Advance(d, 3.25)];
            var expected = item.GetProperty("values").EnumerateArray().Select(v => v.GetDouble()).ToArray();
            for (int i = 0; i < actual.Length; i++) Near(actual[i], expected[i], 1e-8, "host/browser golden fixture parity");
        }
        }
        var shortLegJson = cases.First(c => c.TryGetProperty("name", out var name) && name.GetString() == "eiger-rounded-short-leg").GetProperty("course").GetRawText();
        foreach (int mirror in new[] { 1, -1 })
        {
            var input = JsonSerializer.Deserialize<Course>(shortLegJson, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
            foreach (var p in input.Points) p.X *= mirror;
            var saved = JsonSerializer.Serialize(input.Points); double maximum = 0;
            for (double d = 30; d < 50; d += .001) maximum = Math.Max(maximum, Math.Abs(input.FrameAt(d).SignedCurvature));
            Check(maximum > .5 && maximum < 1.05, "real Eiger corner retains its turn without a false21cm radius from a redundant11cm leg");
            foreach (var p in input.Points) { Near(input.At(p.D).Y, p.Y, 1e-8, "short-leg correction preserves height anchors"); Near(input.At(p.D).Alt, p.Alt, 1e-8, "short-leg correction preserves altitude anchors"); }
            Check(saved == JsonSerializer.Serialize(input.Points), "short-leg correction never edits source coordinates or chainage");
        }
        var compoundJson = cases.First(c => c.GetProperty("course").TryGetProperty("geometryHints", out _)).GetProperty("course").GetRawText();
        Course Compound() => JsonSerializer.Deserialize<Course>(compoundJson, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
        var compound = Compound(); var unmodified = Compound(); unmodified.GeometryHints = null;
        double peak = 0, oldPeak = 0;
        for (double d = 25; d < 45; d += .005) { peak = Math.Max(peak, Math.Abs(compound.FrameAt(d).SignedCurvature)); oldPeak = Math.Max(oldPeak, Math.Abs(unmodified.FrameAt(d).SignedCurvature)); }
        Check(oldPeak > .7, "fixture reproduces crowded Gurten bend"); Near(peak, 1d / 3, 1e-9, "explicit compound turn has declared three-metre radius");
        foreach (var p in compound.Points) { Near(compound.At(p.D).Y, p.Y, 1e-8, "compound turn preserves height anchors"); Near(compound.At(p.D).Alt, p.Alt, 1e-8, "compound turn preserves altitude anchors"); }
        foreach (double d in new double[] { 0, 5, 10, 15, 20, 50, 55, 60 }) { var a = compound.FrameAt(d); var b = unmodified.FrameAt(d); Near(a.Point.X, b.Point.X, 1e-8, "outside correction X unchanged"); Near(a.Point.Y, b.Point.Y, 1e-8, "outside correction height unchanged"); Near(a.Point.Z, b.Point.Z, 1e-8, "outside correction Z unchanged"); Near(a.TangentX, b.TangentX, 1e-8, "outside correction tangent unchanged"); }
        foreach (var change in new Action<CompoundTurnHint>[] { h => h.From = -1, h => h.From = 24.5, h => h.To = 61, h => h.Radius = 0, h => h.Radius = 30, h => h.MaxDeviation = 0, h => h.MaxDeviation = .5, h => h.Reason = "" })
        {
            var invalid = Compound(); change(invalid.GeometryHints!.CompoundTurns[0]); bool rejected = false;
            try { _ = invalid.FrameAt(30); } catch (InvalidDataException) { rejected = true; }
            Check(rejected, "invalid compound-turn range/radius/reason/budget must be rejected");
        }
        foreach (bool duplicate in new[] { false, true })
        {
            var invalid = Compound(); if (duplicate) invalid.GeometryHints!.CompoundTurns = [invalid.GeometryHints.CompoundTurns[0], invalid.GeometryHints.CompoundTurns[0]]; else invalid.GeometryHints!.Version = 2;
            bool rejected = false; try { _ = invalid.FrameAt(30); } catch (InvalidDataException) { rejected = true; } Check(rejected, "unsupported or overlapping hints rejected");
        }
    }
}
