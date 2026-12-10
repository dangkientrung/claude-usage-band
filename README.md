# Claude Usage Band

Shows your Claude 5-hour and weekly usage limits in a small band right above the prompt box, with the time until each window resets. The percentage turns yellow from 70% and red from 90%. It updates after each reply and whenever a limit moves by a point. Figures appear once the session has received its first response.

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
