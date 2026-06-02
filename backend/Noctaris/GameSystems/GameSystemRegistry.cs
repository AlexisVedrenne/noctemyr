using Noctaris.Exceptions;

namespace Noctaris.GameSystems
{
    public class GameSystemRegistry
    {
        private readonly Dictionary<string, IGameSystem> _systems;

        public GameSystemRegistry(IEnumerable<IGameSystem> systems)
        {
            _systems = systems.ToDictionary(s => s.Key);
        }

        public IGameSystem Get(string key)
        {
            if (!_systems.TryGetValue(key, out var system))
                throw new AppException($"Système de jeu inconnu : {key}", 400);
            return system;
        }

        public bool Has(string key) => _systems.ContainsKey(key);

        public IEnumerable<IGameSystem> All => _systems.Values;
    }
}
