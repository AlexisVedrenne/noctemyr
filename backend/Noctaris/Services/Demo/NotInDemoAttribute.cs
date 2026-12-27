using Microsoft.AspNetCore.Mvc.Filters;
using Noctaris.Exceptions;

namespace Noctaris.Services.Demo
{
    /// <summary>
    /// Refused to the visitors of a demo instance: what would let them store files, reach each other or take an account.
    /// The administrator and the preparation of the tables pass. Does nothing on an ordinary instance.
    /// </summary>
    [AttributeUsage(AttributeTargets.Method)]
    public sealed class NotInDemoAttribute : Attribute, IAsyncResourceFilter, IOrderedFilter
    {
        /// <summary>Claim of the sessions that prepare a table. Never given to a visitor.</summary>
        public const string SetupClaim = "demo-setup";

        /// <summary>Before the other filters: an upload is refused without reading it.</summary>
        public int Order => -100;

        public Task OnResourceExecutionAsync(ResourceExecutingContext context, ResourceExecutionDelegate next)
        {
            var http = context.HttpContext;
            if (http.RequestServices.GetRequiredService<DemoOptions>().Enabled
                && (DemoLimits.IsVisitor(http.User, out _) || http.User.Identity?.IsAuthenticated != true))
                throw new AppException("Cette action n'est pas disponible dans la démo.", 403);
            return next();
        }
    }
}
