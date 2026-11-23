using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Noctaris.Localization
{
    /// <summary>
    /// Translates the "message" field of the small anonymous bodies controllers return
    /// (<c>Ok(new { message = "Campagne créée." })</c>, <c>BadRequest(new { message })</c>) when the
    /// client wants English. DTO responses are left untouched.
    /// </summary>
    public sealed class LocalizedMessageFilter : IAsyncResultFilter
    {
        private static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);

        public Task OnResultExecutionAsync(ResultExecutingContext context, ResultExecutionDelegate next)
        {
            if (context.Result is ObjectResult { Value: { } value } result
                && value.GetType().Name.Contains("AnonymousType", StringComparison.Ordinal)
                && MessageTranslator.WantsEnglish(context.HttpContext.Request)
                && JsonSerializer.SerializeToNode(value, Web) is JsonObject body
                && body["message"] is JsonValue raw
                && raw.TryGetValue<string>(out var message))
            {
                body["message"] = MessageTranslator.ToEnglish(message);
                result.Value = body;
            }
            return next();
        }
    }
}
