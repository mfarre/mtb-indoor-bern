using System.Text.Json;
using System.Text.Json.Serialization;

namespace MTBIndoorBern;

internal sealed class RoutePoint
{
    public double D { get; set; }
    public double X { get; set; }
    public double Y { get; set; }
    public double Z { get; set; }
    public double Alt { get; set; }
    public double Grade { get; set; }
}

internal sealed class Course
{
    private double length;
    private RoutePoint[] points = [];
    private RouteGeometry? geometry;
    private RouteGeometryHints? geometryHints;
    public double Length { get => length; set { length = value; geometry = null; } }
    public double Ascent { get; set; }
    // Source data is preserved for metadata/landmarks. Replace the array to edit
    // a route; mutating a point after constructing its geometry is unsupported.
    public RoutePoint[] Points { get => points; set { points = value; geometry = null; } }
    public RouteGeometryHints? GeometryHints { get => geometryHints; set { geometryHints = value; geometry = null; } }
    [JsonIgnore] public RoutePoint[] RenderPoints => Geometry.Points;
    private RouteGeometry Geometry => geometry ??= new(Points, Length, GeometryHints);
    public static Course Load(string file)
    {
        var route = JsonSerializer.Deserialize<Course>(File.ReadAllText(file), new JsonSerializerOptions { PropertyNameCaseInsensitive = true })
            ?? throw new InvalidDataException("The course route is invalid.");
        if (route.Length < 100) throw new InvalidDataException("The course route is too short.");
        _ = route.Geometry;
        return route;
    }
    public RoutePoint At(double distance) => Geometry.Sample(distance);
    public RouteFrame FrameAt(double distance) => Geometry.Frame(distance);
    public double Advance(double distance, double metres) => Geometry.Advance(distance, metres);
    public double MetresBetween(double from, double to) => Geometry.MetresBetween(from, to);
}

// Optional, explicitly reviewed reconstruction of a compound corner. Source
// samples remain unchanged; these are model instructions, not survey data.
internal sealed class RouteGeometryHints
{
    public int Version { get; set; }
    public CompoundTurnHint[] CompoundTurns { get; set; } = [];
}
internal sealed class CompoundTurnHint
{
    public double From { get; set; }
    public double To { get; set; }
    public double Radius { get; set; }
    public double MaxDeviation { get; set; }
    public string Reason { get; set; } = "";
}
