using System.Net;
using System.Net.Sockets;

namespace Noctaris.Services.Demo
{
    /// <summary>A prepared campaign with its accounts. <see cref="EndsAt"/> is set when a visitor takes it.</summary>
    public sealed record DemoTable(string Language, Guid CampaignId, Guid GameMasterId, Guid PlayerId, IReadOnlyList<Guid> AccountIds)
    {
        public DateTime? EndsAt { get; init; }
        /// <summary>Last time a page of the visitor said it was open.</summary>
        public DateTime SeenAt { get; init; }
    }

    public enum DemoRefusal { None, TooManyStarts, Full }

    /// <summary>
    /// The tables of the demo, ready or in use. In memory only: after a restart none is known, and DemoCleanup deletes
    /// the accounts left behind.
    /// </summary>
    public sealed class DemoTables
    {
        private static readonly TimeSpan StartsWindow = TimeSpan.FromHours(1);
        private readonly DemoOptions _options;
        private readonly object _lock = new();
        private readonly List<DemoTable> _ready = [];
        private readonly List<DemoTable> _open = [];
        private readonly Dictionary<string, List<DateTime>> _starts = [];

        public DemoTables(DemoOptions options) => _options = options;

        public void Add(DemoTable table)
        {
            lock (_lock) _ready.Add(table);
        }

        /// <summary>Hands the oldest ready table of the language to a visitor. A refusal does not count as a start.</summary>
        public (DemoTable? Table, DemoRefusal Refusal) Take(string language, IPAddress? address, DateTime now)
        {
            lock (_lock)
            {
                var visitor = VisitorKey(address);
                var starts = _starts.GetValueOrDefault(visitor) ?? [];
                starts.RemoveAll(at => at <= now - StartsWindow);
                if (starts.Count >= _options.StartsPerHour) return (null, DemoRefusal.TooManyStarts);

                var ready = _ready.Find(t => t.Language == language);
                if (ready == null || _open.Count >= _options.MaxTables) return (null, DemoRefusal.Full);

                starts.Add(now);
                _starts[visitor] = starts;
                var table = ready with { EndsAt = now + _options.TableLifetime, SeenAt = now };
                _ready.Remove(ready);
                _open.Add(table);
                return (table, DemoRefusal.None);
            }
        }

        /// <summary>A page of this account is still open.</summary>
        public void Seen(Guid accountId, DateTime now)
        {
            lock (_lock)
            {
                var index = _open.FindIndex(t => t.AccountIds.Contains(accountId));
                if (index >= 0) _open[index] = _open[index] with { SeenAt = now };
            }
        }

        /// <summary>Removes and returns the tables whose time is up, or that their visitor left.</summary>
        public List<DemoTable> TakeExpired(DateTime now)
        {
            lock (_lock)
            {
                var expired = _open.Where(t => t.EndsAt <= now || t.SeenAt <= now - _options.IdleAfter).ToList();
                _open.RemoveAll(expired.Contains);
                foreach (var visitor in _starts.Where(s => s.Value.All(at => at <= now - StartsWindow)).Select(s => s.Key).ToList())
                    _starts.Remove(visitor);
                return expired;
            }
        }

        public HashSet<Guid> KnownAccounts()
        {
            lock (_lock) return _ready.Concat(_open).SelectMany(t => t.AccountIds).ToHashSet();
        }

        public (Dictionary<string, int> Ready, int Open) Count()
        {
            lock (_lock) return (_ready.GroupBy(t => t.Language).ToDictionary(g => g.Key, g => g.Count()), _open.Count);
        }

        /// <summary>One home network = one visitor: an IPv6 connection owns a whole /64, not a single address.</summary>
        internal static string VisitorKey(IPAddress? address)
        {
            if (address == null) return "unknown";
            if (address.IsIPv4MappedToIPv6) address = address.MapToIPv4();
            return address.AddressFamily == AddressFamily.InterNetworkV6
                ? Convert.ToHexString(address.GetAddressBytes(), 0, 8)
                : address.ToString();
        }
    }
}
