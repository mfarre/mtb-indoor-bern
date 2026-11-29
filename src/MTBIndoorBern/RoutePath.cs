namespace MTBIndoorBern;

// A reconstructed riding line, not a resurvey: round individual GPS vertices
// with tangent arcs, instead of clipping a dense filter back onto their corners.
internal sealed class RoutePath
{
    internal readonly record struct V(double X, double Z)
    {
        public static V operator +(V a, V b) => new(a.X + b.X, a.Z + b.Z);
        public static V operator -(V a, V b) => new(a.X - b.X, a.Z - b.Z);
        public static V operator *(V a, double s) => new(a.X * s, a.Z * s);
        public double Length => Math.Sqrt(X * X + Z * Z);
        public V Unit => Length > 1e-10 ? this * (1 / Length) : new(0, 1);
        public V Left => new(-Z, X);
        public V Rotate(double a) => new(X * Math.Cos(a) - Z * Math.Sin(a), X * Math.Sin(a) + Z * Math.Cos(a));
        public static double Dot(V a, V b) => a.X * b.X + a.Z * b.Z;
        public static double Cross(V a, V b) => a.X * b.Z - a.Z * b.X;
    }
    private sealed record Vertex(double D, V P);
    private sealed class Piece
    {
        public double From, To, StartArc, Length, Angle;
        public int Kind; // line, circle, cubic transition
        public V A, B, C, E;
        public (V P, V First, V Second) At(double t)
        {
            if (Kind == 0) return (A + (B - A) * t, B - A, new(0, 0));
            if (Kind == 1) { var r = B.Rotate(Angle * t); return (A + r, r.Left * Angle, r * (-Angle * Angle)); }
            var c1 = (B - A) * 3; var c2 = (C - B * 2 + A) * 3; var c3 = E - C * 3 + B * 3 - A;
            return (A + c1 * t + c2 * (t * t) + c3 * (t * t * t), c1 + c2 * (2 * t) + c3 * (3 * t * t), c2 * 2 + c3 * (6 * t));
        }
        public double Arc(double t)
        {
            if (Kind == 0) return (B - A).Length * t;
            if (Kind == 1) return B.Length * Math.Abs(Angle) * t;
            // Five-point Gauss integration; transition curves are short, smooth
            // and longitudinally monotone, so no vanishing-speed cusp is hidden.
            double[] nodes = [0, -.5384693101056831, .5384693101056831, -.9061798459386640, .9061798459386640];
            double[] weights = [.5688888888888889, .4786286704993665, .4786286704993665, .2369268850561891, .2369268850561891];
            double sum = 0; for (int i = 0; i < 5; i++) sum += weights[i] * At((nodes[i] + 1) * t / 2).First.Length;
            return sum * t / 2;
        }
    }
    private readonly List<Piece> pieces = [];
    private double[] starts = [];
    public double[] Samples { get; }
    public int ModeledTurnarounds { get; private set; }
    public RoutePath(RoutePoint[] source, RouteGeometryHints? hints = null)
    {
        var turns = hints?.CompoundTurns ?? [];
        if (hints is not null && (hints.Version != 1 || hints.CompoundTurns is null || turns.Length > 16))
            throw new InvalidDataException("Invalid course geometry hints.");
        var anchors = new HashSet<double>(); double lastTo = -1;
        foreach (var h in turns)
        {
            if (h is null || !double.IsFinite(h.From) || !double.IsFinite(h.To) || !double.IsFinite(h.Radius) || !double.IsFinite(h.MaxDeviation) ||
                h.From <= 0 || h.To >= source[^1].D || h.To <= h.From || h.To - h.From > 200 || h.From <= lastTo ||
                h.Radius < .5 || h.Radius > 50 || h.MaxDeviation <= 0 || h.MaxDeviation > 10 || string.IsNullOrWhiteSpace(h.Reason) ||
                !source.Any(p => p.D == h.From) || !source.Any(p => p.D == h.To)) throw new InvalidDataException("Invalid course compound-turn hint.");
            anchors.Add(h.From); anchors.Add(h.To); lastTo = h.To;
        }
        var vertices = new List<Vertex>();
        foreach (var point in source)
        {
            var next = new Vertex(point.D, new(point.X, point.Z));
            while (vertices.Count >= 2)
            {
                if (anchors.Contains(vertices[^1].D)) break;
                var a = vertices[^2].P; var b = vertices[^1].P; var u = b - a; var v = next.P - b;
                // A retained GPX corner can lie centimetres before a regular
                // sample. Millimetre coordinate rounding must not make that
                // redundant straight sample squeeze the preceding turn radius.
                // Only a sub-25 cm leg within 2 mm and 0.02 rad qualifies;
                // source/elevation anchors remain in RouteGeometry unchanged.
                double cross = V.Cross(u, v), area = Math.Abs(cross), chord = (next.P - a).Length, forward = V.Dot(u, v);
                bool redundant = Math.Min(u.Length, v.Length) < .25 && area <= .002 * chord && Math.Abs(Math.Atan2(cross, forward)) < .02;
                if ((area > 1e-7 * Math.Max(1, chord) && !redundant) || forward < 0) break;
                vertices.RemoveAt(vertices.Count - 1);
            }
            vertices.Add(next);
        }
        int count = vertices.Count; var original = vertices.ToArray();
        var sourceDs = original.Select(p => p.D).ToArray();
        V Raw(double d) { int i = RouteGeometry.Segment(sourceDs, d); double t = (d - original[i].D) / (original[i + 1].D - original[i].D); return original[i].P + (original[i + 1].P - original[i].P) * t; }
        static double Turn(V a, V b, V c) => Math.Atan2(V.Cross(b - a, c - b), V.Dot(b - a, c - b));
        // Only alternating small deflections qualify as sub-metre GPS jitter.
        // Coherent bends/hairpins are retained and rounded as complete corners.
        for (int i = 2; i < count - 2; i++)
        {
            if (anchors.Contains(original[i].D)) continue;
            double angle = Turn(original[i - 1].P, original[i].P, original[i + 1].P);
            if (Math.Abs(angle) >= .45 || angle * Turn(original[i - 2].P, original[i - 1].P, original[i].P) >= 0 ||
                angle * Turn(original[i].P, original[i + 1].P, original[i + 2].P) >= 0) continue;
            var mean = new V(0, 0); double radius = Math.Min(6, Math.Min(original[i].D, source[^1].D - original[i].D));
            for (int k = -3; k <= 3; k++) mean += Raw(original[i].D + k * radius / 3) * (4 - Math.Abs(k));
            var change = mean * (1d / 16) - original[i].P; if (change.Length > .25) change *= .25 / change.Length;
            vertices[i] = original[i] with { P = original[i].P + change };
        }
        var angles = new double[count]; var cuts = new double[count]; var lengths = new double[count - 1];
        for (int i = 0; i < count - 1; i++) lengths[i] = (vertices[i + 1].P - vertices[i].P).Length;
        for (int i = 1; i < count - 1; i++)
        {
            angles[i] = Turn(vertices[i - 1].P, vertices[i].P, vertices[i + 1].P); double a = Math.Abs(angles[i]);
            if (a < .001 || lengths[i - 1] < 1e-7 || lengths[i] < 1e-7) continue;
            // 0.9 m is a GPS/trail reconstruction corridor, not a surveyed width.
            cuts[i] = Math.Min(.9 * Math.Min(lengths[i - 1], lengths[i]), a > 2.2 ? 4 : Math.Min(8, Math.Min(6 * Math.Tan(a / 2), .9 / Math.Tan(a / 4))));
        }
        for (int i = 0; i < count - 1; i++)
        {
            double sum = cuts[i] + cuts[i + 1], available = lengths[i] * .95;
            if (sum > available && sum > 0) { double factor = available / sum; cuts[i] *= factor; cuts[i + 1] *= factor; }
        }
        void Add(Piece p)
        {
            if (p.To - p.From <= 1e-9) return;
            p.Length = p.Arc(1); p.StartArc = pieces.Count == 0 ? 0 : pieces[^1].StartArc + pieces[^1].Length; pieces.Add(p);
        }
        void Line(V a, V b, double from, double to) => Add(new() { Kind = 0, A = a, B = b, From = from, To = to });
        void Arc(V center, V radius, double angle, double from, double middle, double to)
        {
            Add(new() { Kind = 1, A = center, B = radius, Angle = angle / 2, From = from, To = middle });
            Add(new() { Kind = 1, A = center, B = radius.Rotate(angle / 2), Angle = angle / 2, From = middle, To = to });
        }
        void Transition(V a, V b, V direction, double from, double to)
        {
            double handle = Math.Max(0, V.Dot(b - a, direction)) / 3;
            Add(new() { Kind = 2, A = a, B = a + direction * handle, C = b - direction * handle, E = b, From = from, To = to });
        }
        var current = vertices[0].P; double currentD = vertices[0].D;
        for (int i = 1; i < count - 1; i++)
        {
            var hint = turns.FirstOrDefault(h => h.From == vertices[i].D);
            if (hint is not null)
            {
                int end = vertices.FindIndex(v => v.D == hint.To);
                var a = vertices[i].P; var b = vertices[end].P;
                var u = (a - vertices[i - 1].P).Unit; var v = (vertices[end + 1].P - b).Unit;
                double turn = Math.Atan2(V.Cross(u, v), V.Dot(u, v)), cross = V.Cross(u, v);
                if (Math.Abs(turn) < .15 || Math.Abs(turn) > Math.PI - .02 || Math.Abs(cross) < 1e-8 ||
                    Math.Abs(Turn(vertices[i - 1].P, a, vertices[i + 1].P)) > .02 || Math.Abs(Turn(vertices[end - 1].P, b, vertices[end + 1].P)) > .02)
                    throw new InvalidDataException("Course compound turn requires stable approach and exit tangents.");
                var vertex = a + u * (V.Cross(b - a, v) / cross); double cut = hint.Radius * Math.Tan(Math.Abs(turn) / 2);
                var entry = vertex - u * cut; var exit = vertex + v * cut; var center = entry + u.Left * (Math.Sign(turn) * hint.Radius);
                double entryRun = V.Dot(entry - a, u), exitRun = V.Dot(b - exit, v);
                double from = hint.From + entryRun * (vertices[i + 1].D - hint.From) / (vertices[i + 1].P - a).Length;
                double to = hint.To - exitRun * (hint.To - vertices[end - 1].D) / (b - vertices[end - 1].P).Length;
                if (entryRun <= 0 || exitRun <= 0 || from >= to || from <= hint.From || to >= hint.To)
                    throw new InvalidDataException("Course compound-turn radius does not fit its approach and exit.");
                var radiusVector = entry - center;
                V Modeled(double d) => d < from ? a + (entry - a) * ((d - hint.From) / (from - hint.From)) :
                    d > to ? exit + (b - exit) * ((d - to) / (hint.To - to)) : center + radiusVector.Rotate(turn * (d - from) / (to - from));
                // Check both source anchors and the full intervening line, not
                // just the apex. The declared budget is a hard import guard.
                var sourceDistances = source.Select(p => p.D).ToArray();
                V SourceAt(double d) { int k = RouteGeometry.Segment(sourceDistances, d); var q = source[k]; var r = source[k + 1]; double t = (d - q.D) / (r.D - q.D); return new(q.X + (r.X - q.X) * t, q.Z + (r.Z - q.Z) * t); }
                int checks = (int)Math.Ceiling((hint.To - hint.From) / .02);
                for (int k = 0; k <= checks; k++) { double d = hint.From + (hint.To - hint.From) * k / checks; if ((Modeled(d) - SourceAt(d)).Length > hint.MaxDeviation + 1e-8) throw new InvalidDataException("Course compound turn exceeds its declared deviation budget."); }
                foreach (var q in source.Where(q => q.D >= hint.From && q.D <= hint.To))
                    if ((Modeled(q.D) - new V(q.X, q.Z)).Length > hint.MaxDeviation + 1e-8) throw new InvalidDataException("Course compound turn exceeds its anchor deviation budget.");
                Line(current, a, currentD, hint.From); Line(a, entry, hint.From, from);
                Arc(center, radiusVector, turn, from, (from + to) / 2, to); Line(exit, b, to, hint.To);
                current = b; currentD = hint.To; i = end; continue;
            }
            {
            var p = vertices[i]; double cut = cuts[i], angle = angles[i];
            if (cut < 1e-7) { Line(current, p.P, currentD, p.D); current = p.P; currentD = p.D; continue; }
            var u = (p.P - vertices[i - 1].P).Unit; var v = (vertices[i + 1].P - p.P).Unit;
            double before = (p.D - vertices[i - 1].D) / lengths[i - 1], after = (vertices[i + 1].D - p.D) / lengths[i];
            double from = p.D - cut * before, to = p.D + cut * after; var entry = p.P - u * cut; var exit = p.P + v * cut;
            Line(current, entry, currentD, from);
            if (Math.Abs(angle) <= 2.2)
            {
                double radius = cut / Math.Tan(Math.Abs(angle) / 2); var center = entry + u.Left * (Math.Sign(angle) * radius);
                Arc(center, entry - center, angle, from, p.D, to);
            }
            else
            {
                // A nearly reversing GPS line cannot contain a finite tangent
                // fillet. Infer a small turnaround lane through its source anchor.
                ModeledTurnarounds++; double radius = Math.Min(.8, cut * .32); var startRadius = u.Left * (-Math.Sign(angle) * radius);
                var center = p.P - startRadius.Rotate(angle / 2); var a = center + startRadius; var b = center + startRadius.Rotate(angle);
                double offset = radius * Math.Sin(Math.Abs(angle) / 2), arcFrom = p.D - offset * before, arcTo = p.D + offset * after;
                Transition(entry, a, u, from, arcFrom); Arc(center, startRadius, angle, arcFrom, p.D, arcTo); Transition(b, exit, v, arcTo, to);
            }
            current = exit; currentD = to;
            }
        }
        Line(current, vertices[^1].P, currentD, vertices[^1].D);
        if (pieces.Count == 0 || pieces[^1].StartArc + pieces[^1].Length <= 1e-8) throw new InvalidDataException("The course has no measurable length.");
        starts = pieces.Select(p => p.From).Append(pieces[^1].To).ToArray();
        var samples = new SortedSet<double>(source.Select(p => p.D));
        foreach (var p in pieces)
        {
            int steps = Math.Max(1, (int)Math.Ceiling(p.Length / (p.Kind == 0 ? 1 : .5)));
            if (p.Kind == 1) steps = Math.Max(steps, (int)Math.Ceiling(Math.Abs(p.Angle) / (Math.PI / 36)));
            if (p.Kind == 2)
            {
                bool valid = false;
                while (!valid && steps < 4096)
                {
                    valid = true;
                    for (int i = 0; i < steps; i++)
                    {
                        var a = p.At((double)i / steps).First; var m = p.At((i + .5) / steps).First; var b = p.At((double)(i + 1) / steps).First;
                        if (Math.Abs(Math.Atan2(V.Cross(a, m), V.Dot(a, m))) + Math.Abs(Math.Atan2(V.Cross(m, b), V.Dot(m, b))) > Math.PI / 36) { valid = false; break; }
                    }
                    if (!valid) steps *= 2;
                }
            }
            for (int i = 0; i <= steps; i++) samples.Add(p.From + (p.To - p.From) * i / steps);
        }
        var distinct = new List<double>(); foreach (double d in samples) if (distinct.Count == 0 || d - distinct[^1] > 1e-7) distinct.Add(d);
        distinct[^1] = source[^1].D; Samples = distinct.ToArray();
    }
    public (V Position, V Tangent, double Curvature, double Scale, double Arc) At(double distance)
    {
        var p = pieces[RouteGeometry.Segment(starts, distance)]; double t = Math.Clamp((distance - p.From) / (p.To - p.From), 0, 1);
        var value = p.At(t); double speed = value.First.Length;
        return (value.P, value.First.Unit, speed > 1e-9 ? -V.Cross(value.First, value.Second) / (speed * speed * speed) : 0,
            speed / (p.To - p.From), p.StartArc + p.Arc(t));
    }
}
