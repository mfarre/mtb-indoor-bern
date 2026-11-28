namespace MTBIndoorBern;

internal static class TrailGripTests
{
    private static void Check(bool value,string message){if(!value)throw new Exception("Continuous trail grip: "+message);}
    private static Course Synthetic(Func<double,(double X,double Z)> path,double length=240)
        =>new(){Length=length,Points=Enumerable.Range(0,(int)(length/2)+1).Select(i=>
        {double d=i*2;var p=path(d);return new RoutePoint{D=d,X=p.X,Z=p.Z,Alt=900,Y=900};}).ToArray()};
    internal static Course Hairpin(double radius=12)
        =>Synthetic(d=>d<60?(d,0):d<=60+Math.PI*radius?
            (60+radius*Math.Sin((d-60)/radius),radius*(1-Math.Cos((d-60)/radius))):
            (60-(d-60-Math.PI*radius),2*radius));

    public static void Verify(string? uetlibergFile = null)
    {
        var straight=new TrailPlan(Synthetic(d=>(d,0)));
        var jitter=new TrailPlan(Synthetic(d=>(d,.2*Math.Sin(d*Math.PI/5)+.15*Math.Sin(d*Math.PI/3))));
        Check(straight.Corners.Length==0&&jitter.Corners.Length==0,"Straight GPS jitter must not create corner intervals");
        var h=new TrailHandling();
        for(double d=10;d<220;d+=.4)h.Step(16,0,0,75,false,jitter.At(d),d,.025);
        Check(h.CrashSequence==0&&h.Slip==0,"Signed curvature filtering prevents phantom high-speed crashes on a noisy straight");
        var hairpin=new TrailPlan(Hairpin());double middle=60+6*Math.PI;
        var at=hairpin.At(middle)??throw new Exception("Hairpin contact was lost");
        Check(hairpin.Corners.Length>0&&at.Limit is >4 and <8,"A coherent hairpin survives the noise filter with meaningful local grip");
        Check(hairpin.At(20) is null&&hairpin.At(150) is null,"No constant corner-speed zone leaks into the straight approaches");
        double largestJump=0;double? prior=null;
        for(double d=40;d<120;d+=.1)
        {
            var contact=hairpin.At(d);double demand=contact is null?0:1/(contact.Limit*contact.Limit);
            if(prior.HasValue)largestJump=Math.Max(largestJump,Math.Abs(demand-prior.Value));prior=demand;
        }
        Check(largestJump<.002,"Local corner grip varies continuously instead of switching to a peak 14 metres away");
        var safe=new TrailHandling();var fast=new TrailHandling();
        for(int i=0;i<120;i++)
        {
            safe.Step(at.Limit*.8,0,0,75,false,at,middle,.025);
            if(fast.Recovery==0)fast.Step(at.Limit*1.7,0,0,75,false,at,middle,.025);
        }
        Check(safe.CrashSequence==0&&fast.CrashKind=="corner"&&fast.CrashSequence==1,"Sustained lateral overspeed crashes; a controlled speed retains grip");
        var brief=new TrailHandling();
        brief.Step(at.Limit*1.3,0,0,75,false,at,middle,.025);
        for(int i=0;i<30;i++)brief.Step(5,0,0,75,false,null,150,.025);
        Check(brief.CrashSequence==0&&brief.Slip==0,"A one-step spike cannot trip a corner fall after the trail straightens");
        var rear=new TrailHandling();
        for(int i=0;i<100&&rear.Recovery==0;i++)rear.Step(at.Limit*.95,0,0,75,false,at,middle,.025,rearBrake:1);
        Check(rear.CrashKind=="corner","Locking the rear tyre can lose lateral support in a real bend");
        static double TimeToFall(TrailCorner contact,double dt)
        {
            var handling=new TrailHandling();double elapsed=0;
            while(handling.Recovery==0&&elapsed<4){handling.Step(contact.Limit*1.5,0,0,75,false,contact,contact.Distance,dt);elapsed+=dt;}
            Check(handling.CrashKind=="corner","Overspeed must produce a physical fall event");return elapsed;
        }
        Check(Math.Abs(TimeToFall(at,.025)-TimeToFall(at,.02))<.06,"Corner slip accumulation is stable across physics intervals");
        // This real near-reversal exposed endpoint-angle wrapping: the old
        // filtered curvature was -0.11388/m instead of +0.32867/m, inventing the
        // opposite slide direction and understating lateral demand by almost3x.
        uetlibergFile ??= Path.Combine(AppContext.BaseDirectory,"Scene","courses","uetliberg","route.json");
        var actual=Course.Load(uetlibergFile);var actualPlan=new TrailPlan(actual);
        var mirrored=new Course{Length=actual.Length,Points=actual.Points.Select(p=>new RoutePoint{D=p.D,X=-p.X,Y=p.Y,Z=p.Z,Alt=p.Alt,Grade=p.Grade}).ToArray()};
        var mirrorPlan=new TrailPlan(mirrored);
        var actualTurn=actualPlan.At(11330)??throw new Exception("Actual Uetliberg turnaround contact was lost");
        Check(actualTurn.Direction==1&&actualTurn.Limit is >3 and <3.4,"Unwrapped Uetliberg11330 retains its actual turn side and lateral demand");
        for(double d=11326;d<=11334;d+=.1)
        {
            var right=actualPlan.At(d);var left=mirrorPlan.At(d);
            Check(right is not null&&left is not null&&right.Direction==1&&left.Direction==-1,"A near reversal cannot flip sides while traversing the same coherent bend");
            Check(Math.Abs(right!.Limit-left!.Limit)<1e-8,"Mirroring the route changes direction, not grip demand");
        }
    }
}
