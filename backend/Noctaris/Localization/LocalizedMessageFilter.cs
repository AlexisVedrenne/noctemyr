using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.Options;

namespace Noctaris.Localization
{
    /// <summary>
    /// Translates the "message" field of the small anonymous bodies controllers return
    /// (<c>Ok(new { message = "Campagne créée." })</c>, <c>BadRequest(new { message })</c>) when the
    /// client wants English, and the errors of a refused form (ValidationProblemDetails). DTO
    /// responses and bodies without a message are left untouched.
    /// </summary>
    public sealed class LocalizedMessageFilter : IAsyncResultFilter
    {
        public Task OnResultExecutionAsync(ResultExecutingContext context, ResultExecutionDelegate next)
        {
            if (context.Result is ObjectResult { Value: ValidationProblemDetails problem }
                && MessageTranslator.WantsEnglish(context.HttpContext.Request))
            {
                foreach (var field in problem.Errors.Keys.ToList())
                    problem.Errors[field] = problem.Errors[field].Select(MessageTranslator.ToEnglish).ToArray();
            }
            else if (context.Result is ObjectResult { Value: { } value } result
                && value.GetType().Name.Contains("AnonymousType", StringComparison.Ordinal)
                && MessageTranslator.WantsEnglish(context.HttpContext.Request)
                && MessageOf(value) is { } message)
            {
                // Same JSON settings as every other answer: the body may also carry a DTO, whose
                // graph can loop (campaign / world) and whose enums are sent as text.
                var json = context.HttpContext.RequestServices.GetRequiredService<IOptions<JsonOptions>>().Value.JsonSerializerOptions;
                if (JsonSerializer.SerializeToNode(value, json) is JsonObject body)
                {
                    body["message"] = MessageTranslator.ToEnglish(message);
                    result.Value = body;
                }
            }
            return next();
        }

        private static string? MessageOf(object body) =>
            body.GetType().GetProperty("message", BindingFlags.Public | BindingFlags.Instance | BindingFlags.IgnoreCase)?.GetValue(body) as string;
    }
}
