using System.Security.Claims;
using Microsoft.EntityFrameworkCore;

namespace InterviewPractice;

internal sealed record LessonRef(string Slug,int Version);
internal sealed record LessonSection(string Title,string Text);
internal sealed record InteractiveLesson(string Slug,int Version,string Title,string Topic,string? Concept,int Minutes,
    string[] Prerequisites,string Summary,LessonSection[] Sections,string ExampleKind,LessonRef Example,
    LessonRef Check,string[] Mistakes,LessonRef? Exercise,LessonRef? Review,LessonRef[] Questions,string[] Sources);
internal sealed record LessonCheck(Guid Id);

internal static class Lessons
{
    internal static async Task<QuestionVersion> Question(LessonRef link,PracticeDb db,CancellationToken ct,bool current=false) =>
        await (from q in db.QuestionVersions.AsNoTracking() join h in db.Questions on q.Slug equals h.Slug
            where q.Slug==link.Slug && q.Version==link.Version && (current?h.Published==link.Version:h.Published>=link.Version) select q).SingleOrDefaultAsync(ct)
        ?? throw ApiProblem.Invalid("Bài học cần tham chiếu phiên bản câu hỏi đã xuất bản.");

    internal static async Task Validate(InteractiveLesson l,Materials m,PracticeDb db,CancellationToken ct)
    {
        static bool Text(string? s,int max=4000)=>!string.IsNullOrWhiteSpace(s)&&s.Length<=max;
        static bool Ref(LessonRef? r)=>r!=null && r.Version>0 && r.Slug!=null && System.Text.RegularExpressions.Regex.IsMatch(r.Slug,"^[a-z0-9]+(?:-[a-z0-9]+)*$") && r.Slug.Length<=90;
        if(!Text(l.Title,160)||!Text(l.Summary,1000)||!Catalog.Topics.Any(t=>t.Id==l.Topic)||l.Minutes is <5 or >45
            ||l.Concept!=null&&!m.Concepts.Any(c=>c.Id==l.Concept)||l.Prerequisites is not {Length:<=8}
            ||l.Prerequisites.Any(p=>!Text(p,90))||l.Prerequisites.Distinct().Count()!=l.Prerequisites.Length
            ||l.Sections is not {Length:>=2 and <=8}||l.Sections.Any(s=>s==null||!Text(s.Title,160)||!Text(s.Text))
            ||l.Mistakes is not {Length:>=2 and <=8}||l.Mistakes.Any(s=>!Text(s,1000))
            ||!Ref(l.Example)||!Ref(l.Check)||l.Exercise!=null&&!Ref(l.Exercise)||l.Review!=null&&!Ref(l.Review)||l.Exercise==null&&l.Review==null
            ||l.Questions is not {Length:>=1 and <=5}||l.Questions.Any(r=>!Ref(r))
            ||l.Sources is not {Length:>=1 and <=8}||l.Sources.Any(s=>!Uri.TryCreate(s,UriKind.Absolute,out var u)||u.Scheme!="https"||u.Host!="learn.microsoft.com")
            ||l.ExampleKind is not ("question" or "review")||l.ExampleKind=="question"&&l.Example.Slug==l.Check.Slug)
            throw ApiProblem.Invalid("Kiểm tra nội dung, nguồn Microsoft, ví dụ và câu kiểm tra riêng biệt của bài học.");
        var graph=m.Latest<InteractiveLesson>("lesson").Where(x=>x.Slug!=l.Slug).Append(l).ToDictionary(x=>x.Slug);
        var active=new HashSet<string>();var visited=new HashSet<string>();
        void Visit(string slug) {
            if(!graph.TryGetValue(slug,out var node)||!active.Add(slug))throw ApiProblem.Invalid("Tiên quyết không tồn tại hoặc tạo vòng lặp.");
            if(!visited.Contains(slug)) { foreach(var p in node.Prerequisites)Visit(p); visited.Add(slug); }
            active.Remove(slug);
        }
        Visit(l.Slug);
        // New publications pin the current release; existing lessons retain their reviewed older pins.
        await Question(l.Check,db,ct,current:true);
        foreach(var r in l.Questions)await Question(r,db,ct,current:true);
        if(l.ExampleKind=="question") {
            if(string.IsNullOrWhiteSpace(Catalog.Content(await Question(l.Example,db,ct,current:true)).Code))throw ApiProblem.Invalid("Ví dụ cần đoạn code minh họa.");
        }else m.Find<ReviewCase>("review",l.Example.Slug,l.Example.Version);
        if(l.Exercise is {} exercise)m.Find<ExerciseContent>("exercise",exercise.Slug,exercise.Version);
        if(l.Review is {} review)m.Find<ReviewCase>("review",review.Slug,review.Version);
    }

    private static object Card(InteractiveLesson l)=>new {l.Slug,l.Version,l.Title,l.Topic,l.Concept,l.Minutes,l.Summary};
    public static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/lessons",(Materials m)=>m.Latest<InteractiveLesson>("lesson").Select(Card));
        api.MapGet("/lessons/{slug}",async(string slug,int? version,string? mode,Materials m,PracticeDb db,CancellationToken ct)=>{
            var l=m.Find<InteractiveLesson>("lesson",slug,version);
            var check=await Question(l.Check,db,ct);
            // Blind mode deliberately omits teaching text and example answers from its response.
            if(mode=="check")return Results.Ok(new {lesson=Card(l),check=new {check.Slug,check.Version,check.Title}});
            object example;
            if(l.ExampleKind=="question") {
                var q=Catalog.Content(await Question(l.Example,db,ct));
                example=new {q.Title,prompt=q.Context+" "+q.Prompt,q.Code,walkthrough=q.Explanation,deeper=q.Alternative+" "+q.FollowUp};
            }else {
                var r=m.Find<ReviewCase>("review",l.Example.Slug,l.Example.Version);
                example=new {r.Title,prompt=r.Context,code=string.Join('\n',r.Diff),walkthrough=r.Cause+" "+r.Repair,deeper=r.Check};
            }
            var exercise=l.Exercise is {} practice?m.Find<ExerciseContent>("exercise",practice.Slug,practice.Version):null;
            var questions=new List<object>();
            foreach(var link in l.Questions){var q=await Question(link,db,ct);questions.Add(new{q.Slug,q.Version,q.Title});}
            return Results.Ok(new {lesson=l,example,check=new {check.Slug,check.Version,check.Title},
                exercise=exercise==null?null:new{exercise.Slug,exercise.Version,exercise.Title,exercise.Kind},questions,
                prerequisites=l.Prerequisites.Select(p=>Card(m.Find<InteractiveLesson>("lesson",p,null)))});
        });
        api.MapPost("/lessons/{slug}/{version:int}/check",async(string slug,int version,LessonCheck input,ClaimsPrincipal user,
            Materials m,PracticeDb db,TimeProvider clock,CancellationToken ct)=>{
            if(input.Id==Guid.Empty)throw ApiProblem.Invalid("Cần mã lượt kiểm tra.");
            var l=m.Find<InteractiveLesson>("lesson",slug,version);
            var q=await Question(l.Check,db,ct);
            await using var tx=await db.LockLearning(user.Id(),ct);
            var old=await db.StudySessions.AsNoTracking().SingleOrDefaultAsync(s=>s.Id==input.Id,ct);
            var plan=DataJson.Write(new[]{new StudyItem(q.Slug,q.Version,q.Title,q.Minutes,q.Topic)});
            if(old!=null && (old.UserId!=user.Id()||old.Plan!=plan))throw ApiProblem.Conflict();
            var result=old!=null?await StudySessions.View(old,db,ct):await StudySessions.Save(db,new StudySession{
                Id=input.Id,UserId=user.Id(),Mode=Catalog.Content(q).Quiz!=null?"quiz":"essay",Minutes=q.Minutes,
                StartedAt=clock.GetUtcNow(),Plan=plan},ct);
            await tx.CommitAsync(ct);
            return result;
        }).RequireAuthorization();
    }
}
