namespace MTBIndoorBern;

internal static class BrakeCaptureTests
{
    private static void Check(bool value, string message) { if (!value) throw new Exception("Brake capture: " + message); }
    private static void Reject(Action action, string message)
    {
        try { action(); } catch (InvalidOperationException) { return; }
        throw new Exception("Brake capture: " + message);
    }
    public static void Verify()
    {
        var input = new BrakeInputState();
        Reject(() => input.Capture(true, 0), "No sample cannot be captured");
        input.Accept(BrakeProtocolTests.Frame(1, 50, 1000, 2000, leftStatus: 0x37, leftAgc: 128), 50);
        var first = input.Capture(true, 50);
        Check(first.Raw == 1000 && first.Provisional, "First live diagnostic-warning sample captures immediately");
        input.Accept(BrakeProtocolTests.Frame(2, 100, 1080, 1750, leftStatus: 0x37, leftAgc: 128), 100);
        Check(input.Capture(true, 100).Raw == 1080 && input.Capture(false, 100).Raw == 1750,
            "Capture copies each latest angle, despite preceding motion or less than half a second of history");
        Check(input.Capture(true, 849).Raw == 1080, "A still-fresh accepted frame is available");
        Reject(() => input.Capture(true, 850), "An expired frame never saves an old angle");
        input.Accept(BrakeProtocolTests.Frame(3, 150, 1100, 1700, flags: 5), 900);
        Reject(() => input.Capture(true, 900), "Read failure blocks affected channel");
        Check(input.Capture(false, 900).Raw == 1700, "The independent readable channel still captures");
        input.Accept(BrakeProtocolTests.Frame(4, 200, leftStatus: 0x17), 950);
        Reject(() => input.Capture(true, 950), "Unknown status bits cannot bypass missing magnet detection");
        input.Accept(BrakeProtocolTests.Frame(5, 250, flags: 0), 1000);
        Reject(() => input.Capture(false, 1000), "Mux failure cannot capture a cached value");
        input.Accept(new byte[19], 1050);
        Reject(() => input.Capture(true, 1050), "Malformed packet clears capture availability");
    }
}
