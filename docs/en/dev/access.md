# Access rights

## Two kinds of roles

- **Account roles**: `Player`, `Admin`, `SuperAdmin`. For the administration only.
- **Campaign roles**: `Player`, `GameMaster`, `Observer`. For everything else.

The owner of a world is always the GM of its campaigns.

## Checking

Every content route starts with `ICampaignAccessService`:

```csharp
[HttpPut("stage/{stageId}/weather")]
[Authorize]
public async Task<IActionResult> UpdateWeather(Guid stageId, [FromBody] UpdateWeatherRequest request)
{
    await _access.EnsureStageGameMasterAsync(stageId, UserId);
    // …
}
```

`[Authorize]` only says the person is signed in. Forgetting the next line opens the data to the whole instance.

## The rules

| Who | May |
|---|---|
| Member | Read |
| GM | Write |
| Player | Act with their characters and tokens, open an unlocked door |

- **The status counts**: `PlayerActionScope` says whether a player's action needs an active campaign (`Map`) or only an open one (`Character`). The GM is never blocked.
- **A cross reference stays in the campaign**: stairs, a gift or a pick-up cannot aim at someone else's.
- **Refusal: 403.** A 401 signs the user out.
- A player shown to others goes through `OwnerDto`, never `UserDto`, which holds the address and the roles.

## Sessions

A JWT that lasts 8 hours. Its account is checked again on every request: disabling it cuts the access at once. Media and the hub also accept the token in the address, because an `<img>` tag cannot send a header.

`tests/integration/access-control.mjs` checks all this, route by route. Add every new route to it.
