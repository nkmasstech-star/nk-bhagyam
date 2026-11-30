#!/bin/bash
# One-time Google Cloud setup so GitHub Actions can send push messages with no stored key (Workload Identity).
# Run once in Cloud Shell of project malabar-results.
P=malabar-results; N=946784364439; SA=malabar-push@$P.iam.gserviceaccount.com
REPO=nkmasstech-star/nk-bhagyam
gcloud config set project $P
gcloud services enable iamcredentials.googleapis.com sts.googleapis.com fcm.googleapis.com firestore.googleapis.com
gcloud iam service-accounts describe $SA >/dev/null 2>&1 || gcloud iam service-accounts create malabar-push --display-name="Malabar push sender"
sleep 5
gcloud projects add-iam-policy-binding $P --member=serviceAccount:$SA --role=roles/firebasecloudmessaging.admin --condition=None -q >/dev/null && echo "role fcm ok"
gcloud projects add-iam-policy-binding $P --member=serviceAccount:$SA --role=roles/datastore.user --condition=None -q >/dev/null && echo "role firestore ok"
gcloud iam workload-identity-pools describe github --location=global >/dev/null 2>&1 || gcloud iam workload-identity-pools create github --location=global --display-name=GitHub
gcloud iam workload-identity-pools providers describe github --location=global --workload-identity-pool=github >/dev/null 2>&1 || \
  gcloud iam workload-identity-pools providers create-oidc github --location=global --workload-identity-pool=github \
    --issuer-uri=https://token.actions.githubusercontent.com \
    --attribute-mapping=google.subject=assertion.sub,attribute.repository=assertion.repository \
    --attribute-condition="assertion.repository=='$REPO'"
gcloud iam service-accounts add-iam-policy-binding $SA --role=roles/iam.workloadIdentityUser \
  --member=principalSet://iam.googleapis.com/projects/$N/locations/global/workloadIdentityPools/github/attribute.repository/$REPO >/dev/null && echo "binding ok"
echo "=== WIF SETUP FINISHED ==="
