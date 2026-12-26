# Security and privacy

## To do on an online instance

- Serve it over **HTTPS** only.
- Give the database a long random password. Do not reuse the examples.
- Create the administrator account right after the first start.
- Do not expose the database or Redis to the internet. The provided `docker-compose.yml` does not.
- Update, and back up.

## What Noctemyr does

- **The GM's secrets stay with the GM**: notes, private journal, hidden pins, hidden names, secret rolls and the sheets of their characters are not sent to the players. There is a [limit](/gm/vision#what-players-cannot-see) for the position of the tokens.
- **Every request is checked** by the server: being signed in is not enough, you must be a member of the campaign.
- Passwords are stored one-way encrypted. Sign-in attempts are limited.
- Photos lose their GPS position when uploaded.
- Disabling an account ends its session at once.

## Which data?

Everything is on your machine: accounts (username, name, address), campaigns, messages and files. There is no audience measurement, no advertising and no third-party service, except:

- **YouTube**, if a GM plays a YouTube track: everyone's browser connects to it;
- **your mail server**, if you set one up.

Voice is neither sent nor recorded: see [Voice and sound](/play/voice-and-sound).

If you open your instance to others, you are responsible for their data. Deleting an account erases its worlds and its files.

## If you modify the app

Noctemyr is licensed under the AGPL-3.0. If other people use your modified version online, you must offer them its source code. Put the address of your repository in `repository`, in `frontend/package.json`: the **Source code** button of the **About** page follows it. Without changes, there is nothing to do.

## Reporting a vulnerability

**No public issue.** On GitHub, **Security** tab › **Report a vulnerability**. Details in [SECURITY.md](https://github.com/AlexisVedrenne/noctemyr/blob/HEAD/SECURITY.md).
