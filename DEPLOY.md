# Deploying with GitHub Actions

Every push to `main` runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):

1. **Lint and build** on GitHub's runner. If lint or the build fails, nothing is deployed.
2. **Deploy**: the commit is packaged with `git archive`, copied to the server over SSH, and [`scripts/deploy.sh`](scripts/deploy.sh) runs there. That script:
   - unpacks the release into `~/remit-next`,
   - copies in `.env.production.local` and any font that isn't in git from the live release,
   - runs `npm ci` and `npm run build`,
   - swaps the folders (the old release is kept as `~/remit-prev`) and restarts the pm2 app,
   - checks `http://127.0.0.1:3400/login`. If that doesn't answer 200 within about 40 seconds, it **rolls back** to the previous release on its own.
3. **Check the live site**: the job fails if `https://remit.nexarrow.eu/login` doesn't answer 200.

You can also start a deploy by hand: **Actions → Deploy → Run workflow**.

## One-time setup

Replace `<server-ip>` with your server's public IP and `<your-key>.pem` with the key you already use to SSH in.

### 1. Make a deploy key just for GitHub

Use a separate key so you can revoke it without touching your own login. On your computer:

```bash
ssh-keygen -t ed25519 -C "github-actions nexremit" -f nexremit_deploy -N ""
```

This creates `nexremit_deploy` (private) and `nexremit_deploy.pub` (public).

### 2. Allow that key on the server

```bash
ssh -i <your-key>.pem ubuntu@<server-ip> "cat >> ~/.ssh/authorized_keys" < nexremit_deploy.pub
```

Check it works:

```bash
ssh -i nexremit_deploy ubuntu@<server-ip> "pm2 ls"
```

### 3. Record the server's host key

So the workflow can confirm it's talking to your server:

```bash
ssh-keyscan -H <server-ip> > known_hosts.txt
```

### 4. Add four repository secrets

GitHub → the repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Name | Value |
|---|---|
| `DEPLOY_HOST` | your server's IP |
| `DEPLOY_USER` | `ubuntu` |
| `DEPLOY_SSH_KEY` | the whole contents of `nexremit_deploy`, including the `BEGIN` and `END` lines |
| `DEPLOY_KNOWN_HOSTS` | the whole contents of `known_hosts.txt` |

Then delete `nexremit_deploy` and `known_hosts.txt` from your computer, or keep them somewhere private. Never commit them.

### 5. Optional: approve deploys by hand

**Settings → Environments → production → Required reviewers.** Each deploy will then wait for your approval in the Actions tab.

### 6. Push

```bash
git push origin main
```

Watch it under **Actions → Deploy**. The first run takes about 3 minutes.

## What the server needs (already set up)

- Node 24, pm2 (app name `remit-desk`, port 3400), nginx site `remit` and a certbot certificate for `remit.nexarrow.eu`
- headless Chrome and fonts for PDF reports (`CHROME_PATH`, `fontconfig fonts-liberation fonts-dejavu-core`)
- `~/remit/.env.production.local` holding `SESSION_SECRET`, `MONGODB_URI`, `MONGODB_DB` and `CHROME_PATH`. Add `ALLOW_SIGNUPS=true` only to reopen sign-ups.

The deploy never overwrites `.env.production.local`. To change a setting, edit that file on the server and run `pm2 restart remit-desk --update-env`.

## Rolling back

Easiest: open an older successful run in **Actions** and choose **Re-run all jobs**. That redeploys that commit.

Or on the server, swap back to the previous release:

```bash
cd ~ && mv remit remit-bad && mv remit-prev remit && pm2 restart remit-desk --update-env
```

## Troubleshooting

| Error in the Actions log | Fix |
|---|---|
| `Permission denied (publickey)` | The public key isn't in `~/.ssh/authorized_keys` on the server, or `DEPLOY_SSH_KEY` is incomplete. Paste the whole private key. |
| `Host key verification failed` | Run step 3 again and update `DEPLOY_KNOWN_HOSTS`. This also happens if the server was rebuilt. |
| `Missing ~/remit/.env.production.local` | The server folder was moved or deleted. Restore the env file. |
| `Health check failed … Rolling back` | The new build didn't start. On the server, `pm2 logs remit-desk --lines 50` shows why. |
| Lint or build fails | Fix it locally (`npm run lint`, `npm run build`) and push again. |
