# RoutinePick preview-only voiced Shorts

The pipeline selects a draft, requests Korean Google Neural2 narration for four scenes,
aligns each cut to its narration, and encodes an H.264/AAC vertical MP4. Before replacing
the preview it independently decodes all streams and checks signal energy in each scene,
duration and checksum. A failing run leaves the last preview untouched. This does not
publish to routinepick.com, YouTube or any other external destination.

## One-time cloud connection

The existing browser-based Google TTS uses a Vercel-only Google identity provider. Do
not broaden that provider and do not copy a service-account JSON key into GitHub.
Create a separate Google Workload Identity Federation provider for GitHub Actions at
https://token.actions.githubusercontent.com, following Google's deployment-pipeline
guide. Leave the default provider audience, or explicitly allow its HTTPS resource URL
as used by scripts/shorts-google-voice.js. Map google.subject=assertion.sub and
attribute.repository_id=assertion.repository_id. Restrict the provider using:

    assertion.repository_owner_id == '326789621' &&
    assertion.repository_id == '1409479130' &&
    assertion.workflow_ref in [
      'sikky777-netizen/routinepick/.github/workflows/daily-short.yml@refs/heads/routinepick-v2-analysis',
      'sikky777-netizen/routinepick/.github/workflows/daily-short.yml@refs/heads/main'
    ] &&
    assertion.event_name in ['push','schedule','workflow_dispatch']

Use a dedicated service account allowed to call Cloud Text-to-Speech and consume the
quota project, with no other application roles. Grant roles/iam.workloadIdentityUser
on this account only to the repository_id=1409479130 attribute from the dedicated
pool, not to the whole provider's issuer. Enable the relevant TTS, IAM Credentials
and STS APIs and verify the project's budget before enabling recurring synthesis.
The service account and provider identifiers are configuration metadata, not secrets.

Set repository Actions variables:
- RP_SHORTS_WIF_PROVIDER: projects/NUMBER/locations/global/workloadIdentityPools/POOL/providers/PROVIDER
- RP_SHORTS_TTS_SERVICE_ACCOUNT: dedicated service account email
- RP_SHORTS_GCP_PROJECT: TTS quota project ID

The workflow can be tested on a preview-branch push that changes its workflow file.
GitHub requires a scheduled or manually dispatched workflow to exist on the default
branch. For unattended runs, add only this workflow to main after checking the
deployment policy; do not merge the preview site or promote a production deployment.
The workflow checks out and updates only routinepick-v2-analysis, and keeps the
default-branch website content independent. Its schedule is 06:10 Korea time.

References: https://cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines
and https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule
