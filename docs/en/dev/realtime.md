# Real time

A SignalR hub: `/api/hubs/game?access_token=…`.

## Groups

| Group | Receives |
|---|---|
| `campaign:{id}` | What concerns the campaign: chat, combat, characters |
| `stage:{id}` | What happens on a level: tokens, walls, weather |
| `…:gm` | The GM only |
| `…:players` | The players only |
| `user:{id}` | One person |

::: danger The rule to remember
Data reserved for the GM goes to the **`:gm`** sub-group, never to the common group. Hiding it in the interface protects nothing: it is in the browser.
:::

Example: with hidden HP, `:gm` receives the real numbers, `:players` receives 0 / 0.

## From an action to the others' screens

1. The client calls the API over REST, with an `X-Client-Id` header.
2. The service saves, then calls `IRealtimeNotifier`.
3. Every client receives the event. The one who acted recognises its identifier and ignores it: it already has the change.

Without that header, the event is broadcast anyway.

## Adding an event

One file per domain, with the same names on both sides:

1. `Hubs/GameHub.cs`: the method in `IGameClient`.
2. `Services/Realtime/Contracts/IRealtimeNotifier.<Domain>.cs` and `Notifier/RealtimeNotifier.<Domain>.cs`: the `Broadcast…` method.
3. `frontend/src/realtime/events/<domain>.ts`: its type and its line in the list at the bottom. If you forget it, type checking fails.
4. The composable that listens to it, in `composables/realtime/`.

## What is not saved

Pings, cursors, ruler, drawings and voice go through the hub without touching the database. Their rate is limited **on the server**, and the identity of the sender comes from their connection, never from the message.

## Traps

- **SignalR does not send `null` values.** When a field was emptied, it is missing: the client must set it to `null` itself.
- **After a cut**, the client reconnects, joins its groups and loads everything again. Do not write anything that assumes every event was received.
- `realtime.setHandlers` **adds** listeners. Called during `setup`, it unsubscribes by itself; after an `await`, keep the function it returns and call it on unmount.
- Removing a member or changing their role closes their connections to the campaign: otherwise, they would keep their groups.
