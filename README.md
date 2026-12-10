# Claude Usage Band

Shows your Claude 5-hour and weekly usage limits in a small band right above the prompt box, with when each window resets, in your local time, for example `5-hour: 27% · resets 20:40   Weekly: 98% · resets Fri 06:00`. The percentage turns yellow from 70% and red from 90%.

- Shows the last known figures as soon as a session opens, before any message; a window past its reset time shows 0%.
- Updates after each reply, and tries to read your live usage every minute (where your sign-in allows it).
- Works on Pro and Max subscriptions; with an API key there are no 5-hour or weekly limits to show.

## Time zone

Reset times use your computer's time zone, so they match the app's usage page. To pin a time zone (for example in a cloud session, which runs in UTC), set the plugin's **Time zone** option (in Claude Code's `/config` menu) to an IANA name such as `Asia/Ho_Chi_Minh`.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install usage-band --marketplace dangkientrung/claude-usage-band
```

Answer `y` to add the marketplace, then choose the **user** scope so it loads in every session.

From a shell:

```bash
claude plugin install usage-band --marketplace dangkientrung/claude-usage-band
```

In the desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `dangkientrung/claude-usage-band`, then **Add plugin**.
