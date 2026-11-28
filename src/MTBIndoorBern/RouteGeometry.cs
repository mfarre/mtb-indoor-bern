namespace MTBIndoorBern;

internal sealed record RouteFrame(RoutePoint Point, double TangentX, double TangentY, double TangentZ,
    double SignedCurvature, double HorizontalScale, double SpatialScale);

// Keep this algorithm in parity with Scene/route-sampling.js. Chainage is never
// renumbered: photos, sector starts and constructed jumps retain their anchors.
internal sealed class RouteGeometry
{
    public const int Version = 3;
    private readonly RoutePath path;
    private readonly Axis height, altitude;
    private readonly double[] arc, arcDistances;
    public double Length { get; }
    public RoutePoint[] Points { get; }
    private static double Norm(double x, double z) => Math.Sqrt(x * x + z * z);
    public RouteGeometry(RoutePoint[] source, double length, RouteGeometryHints? hints = null)
    {
        if (!double.IsFinite(length) || length <= 0 || length > 1000000 || source is null || source.Length < 2 ||
            source.Any(p => p is null || !double.IsFinite(p.D) || !double.IsFinite(p.X) || !double.IsFinite(p.Y) || !double.IsFinite(p.Z) || !double.IsFinite(p.Alt) || !double.IsFinite(p.Grade)) ||
            Math.Abs(source[0].D) > 1e-8 || Math.Abs(source[^1].D - length) > 1e-6 ||
            source.Zip(source.Skip(1)).Any(p => p.First.D >= p.Second.D)) throw new InvalidDataException("The course route is invalid.");
        Length = length;
        path = new(source, hints);
        var distances = source.Select(p => path.At(p.D).Arc).ToArray();
        if (distances.Zip(distances.Skip(1)).Any(p => p.First >= p.Second)) throw new InvalidDataException("The course contains a stationary horizontal segment.");
        height = new(distances, source.Select(p => p.Y).ToArray());
        altitude = new(distances, source.Select(p => p.Alt).ToArray());
        Points = path.Samples.Select(Sample).ToArray();
        arcDistances = Points.Select(p => p.D).ToArray();
        arc = new double[Points.Length];
        for (int i = 1; i < Points.Length; i++)
        {
            var a = Points[i - 1]; var b = Points[i]; double h = Norm(b.X - a.X, b.Z - a.Z), dy = b.Y - a.Y;
            a.Grade = h > 1e-9 ? 100 * dy / h : 0;
            arc[i] = arc[i - 1] + Math.Sqrt(h * h + dy * dy);
        }
        Points[^1].Grade = Points[^2].Grade;
        if (arc[^1] <= 1e-8) throw new InvalidDataException("The course has no measurable length.");
    }
    private double Clamp(double d) => double.IsNaN(d) || d < 0 ? 0 : Math.Min(Length, d);
    public RoutePoint Sample(double distance) => Frame(distance).Point;
    public RouteFrame Frame(double distance)
    {
        double d = Clamp(distance);
        var horizontal = path.At(d); var y = height.At(horizontal.Arc); var alt = altitude.At(horizontal.Arc);
        double grade = y.First * 100;
        var point = new RoutePoint { D = d, X = horizontal.Position.X, Y = y.Value, Z = horizontal.Position.Z, Alt = alt.Value, Grade = grade };
        return new(point, horizontal.Tangent.X, y.First, horizontal.Tangent.Z, horizontal.Curvature, horizontal.Scale,
            horizontal.Scale * Math.Sqrt(1 + y.First * y.First));
    }
    public int ModeledTurnarounds => path.ModeledTurnarounds;
    private double ArcAt(double distance)
    {
        double d = Clamp(distance); int i = Segment(arcDistances, d);
        double t = (d - Points[i].D) / (Points[i + 1].D - Points[i].D); return arc[i] + (arc[i + 1] - arc[i]) * t;
    }
    public double MetresBetween(double from, double to) => ArcAt(to) - ArcAt(from);
    public double Advance(double distance, double metres)
    {
        if (!double.IsFinite(metres) || metres == 0) return Clamp(distance);
        double target = Math.Clamp(ArcAt(distance) + metres, 0, arc[^1]);
        if (target >= arc[^1]) return Length;
        int i = Segment(arc, target); double span = arc[i + 1] - arc[i];
        return span > 1e-10 ? Points[i].D + (Points[i + 1].D - Points[i].D) * (target - arc[i]) / span : Points[i].D;
    }
    internal static int Segment(double[] ds, double d)
    {
        int lo = 0, hi = ds.Length - 1;
        while (hi - lo > 1) { int mid = (lo + hi) / 2; if (ds[mid] <= d) lo = mid; else hi = mid; }
        return lo;
    }
    private sealed class Axis
    {
        private readonly double[] ds, values, slopes;
        public Axis(double[] distances, double[] data, bool monotone = true)
        {
            ds = distances; values = data; int n = ds.Length; slopes = new double[n];
            var h = new double[n - 1]; var delta = new double[n - 1];
            for (int i = 0; i < n - 1; i++) { h[i] = ds[i + 1] - ds[i]; delta[i] = (values[i + 1] - values[i]) / h[i]; }
            if (n == 2) { slopes[0] = slopes[1] = delta[0]; return; }
            if (!monotone)
            {
                slopes[0] = delta[0]; slopes[^1] = delta[^1];
                for (int i = 1; i < n - 1; i++) slopes[i] = (h[i] * delta[i - 1] + h[i - 1] * delta[i]) / (h[i - 1] + h[i]);
                return;
            }
            static double End(double h0, double h1, double d0, double d1)
            {
                double value = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
                if (Math.Sign(value) != Math.Sign(d0)) return 0;
                return Math.Sign(d0) != Math.Sign(d1) && Math.Abs(value) > 3 * Math.Abs(d0) ? 3 * d0 : value;
            }
            slopes[0] = End(h[0], h[1], delta[0], delta[1]); slopes[^1] = End(h[^1], h[^2], delta[^1], delta[^2]);
            for (int i = 1; i < n - 1; i++)
            {
                if (delta[i - 1] == 0 || delta[i] == 0 || Math.Sign(delta[i - 1]) != Math.Sign(delta[i])) continue;
                double w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
                slopes[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
            }
        }
        public (double Value, double First, double Second) At(double d)
        {
            int i = Segment(ds, d); double h = ds[i + 1] - ds[i], t = (d - ds[i]) / h;
            double a = values[i], b = slopes[i] * h, c = 3 * (values[i + 1] - a) - 2 * b - slopes[i + 1] * h,
                e = 2 * (a - values[i + 1]) + b + slopes[i + 1] * h;
            return (a + t * (b + t * (c + t * e)), (b + t * (2 * c + 3 * e * t)) / h, (2 * c + 6 * e * t) / (h * h));
        }
    }
}
