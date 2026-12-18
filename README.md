# FileFerry for Windmill

Share files through expiring download links in [Windmill](https://www.windmill.dev/). Add **Share File** to a flow or try the included [sales report example](f/fileferry/sales_report.flow/flow.yaml). **Get Credits** checks the connected account’s remaining storage and download allowance without uploading a file.

## Install

Clone this repository and run the following commands from its root with Node.js 24 or later. Replace `YOUR_WORKSPACE_ID` with your Windmill workspace ID. For a self-hosted instance, use its base URL in place of `https://app.windmill.dev/`.

```sh
npm ci --ignore-scripts
npx wmill workspace add fileferry-target YOUR_WORKSPACE_ID https://app.windmill.dev/
npx wmill sync push --workspace fileferry-target --dry-run --keep-deleted
```

Review the preview before deploying. Windmill uses `f/` for [workspace folders](https://www.windmill.dev/docs/core_concepts/roles_and_permissions), so `f/fileferry/share_file` is the `share_file` script in the `fileferry` folder. The [sync configuration](wmill.yaml) selects the FileFerry resource type and the `f/fileferry` folder. It excludes saved connections, variables and secrets. Existing scripts and flows at the same paths may be updated.

```sh
npx wmill sync push --workspace fileferry-target --keep-deleted
```

## Connect FileFerry

1. Sign in to a [FileFerry client](https://fileferry.tinysmartapps.com/). Open **Settings → Upload token** and select **Copy upload token**.
2. Save the token as a Windmill **secret variable**, for example `f/fileferry/upload_token`.
3. In **Resources**, create a resource of type `fileferry`. Use the variable picker to set **Upload token** to `$var:f/fileferry/upload_token`.
4. Run **Get Credits** with this resource. The result includes `remainingStorageByteDays` and `remainingBandwidthBytes`.

Uploads use the connected account’s credits. Sign in to a FileFerry client with the same account to manage credits and previous uploads. To renew an expired token, update the secret variable.

## Share File

| Input | Usage |
| --- | --- |
| `connection` | Select your FileFerry resource. |
| `file` | Choose a file or pass its Base64 content or a Base64 data URL from an earlier step. |
| `fileName` | Provide a name with an extension, such as `report.csv`. Omit the directory path. |
| `keepForDays` | Choose 1–365 days. Defaults to 1. |
| `directDownload` | Defaults to `false` for the FileFerry download page. Set to `true` to skip the page when possible. |
| `password` | Optional download password for either mode. Leave blank for an unprotected link. Use a separate secret and share it with the recipient separately. |
| `logoUrl` | Optional public HTTPS image URL, such as a PNG or SVG. A direct download may skip the page that displays the logo. |

The script uploads the file in parts and verifies its SHA-256 digest before returning `downloadUrl`, `fileName`, `fileSize` in bytes and `keepForDays`. If the step ID is `share`, use `results.share.downloadUrl` in the next step. Windmill’s input size limits apply to the Base64 data.

Anyone with an unprotected link can download the file until it expires. Limit access to the resource and run history, which may contain file contents and download links. Never use the upload token as a download password.

## Try the sales report flow

Run **Share a sales report with FileFerry** with your connection. It generates a sample CSV and returns a one-day link. Leave **SMTP connection**, **From** and **To** empty to skip email delivery.

To email the link, fill in all three fields. Use an SMTP resource with `host`, `port`, `user` and `password`. Each run creates a new upload. If email delivery fails, retry only the email step with the existing result.

## License

[MIT](LICENSE)
