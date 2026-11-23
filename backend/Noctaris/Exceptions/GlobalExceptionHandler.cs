using Microsoft.AspNetCore.Diagnostics;

namespace Noctaris.Exceptions
{
    /// <summary>
    /// Single place where exceptions become HTTP responses.
    /// AppException → its status code and message (meant for the user).
    /// Anything else → logged with its stack trace, generic 500 to the client
    /// (internal messages from EF/Npgsql must never reach the browser).
    /// Response shape stays { message } — the frontend reads that field.
    /// </summary>
    public sealed class GlobalExceptionHandler : IExceptionHandler
    {
        private readonly ILogger<GlobalExceptionHandler> _logger;

        public GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger)
        {
            _logger = logger;
        }

        public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken cancellationToken)
        {
            if (exception is OperationCanceledException && context.RequestAborted.IsCancellationRequested)
            {
                // Client went away: nothing to answer.
                return true;
            }

            int status;
            string message;
            if (exception is AppException app)
            {
                status = app.StatusCode;
                message = app.Message;
                if (status >= 500)
                    _logger.LogError(exception, "AppException {Status} on {Method} {Path}", status, context.Request.Method, context.Request.Path);
            }
            else
            {
                status = StatusCodes.Status500InternalServerError;
                message = "Une erreur interne est survenue.";
                _logger.LogError(exception, "Unhandled exception on {Method} {Path}", context.Request.Method, context.Request.Path);
            }

            context.Response.StatusCode = status;
            message = Noctaris.Localization.MessageTranslator.Translate(message, context.Request);
            await context.Response.WriteAsJsonAsync(new { message }, cancellationToken);
            return true;
        }
    }
}
