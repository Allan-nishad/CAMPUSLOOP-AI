# CAMPUSLOOP AI — AWS Deployment & Teardown Guide

Region: **Asia Pacific (Sydney) — `ap-southeast-2`**

Existing Resource Names:
- DynamoDB Table: `CampusLoop` (Partition key: `id` String, no sort key)
- Lambda Function: `campusloop-api` (Python 3.12)
- API Gateway HTTP API: `campusloop-http-api` (Payload format 2.0)

## 1. DynamoDB Table (`CampusLoop`)
Verify the existing `CampusLoop` table in `ap-southeast-2`:
- Table name: `CampusLoop`
- Partition key: `id` (String), no sort key.

## 2. IAM Execution Role for `campusloop-api`
Attach this inline policy to the `campusloop-api` Lambda execution role (no AWS access keys needed):
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:UpdateItem",
        "dynamodb:Scan"
      ],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/CampusLoop"
    },
    {
      "Effect": "Allow",
      "Action": [
        "bedrock:InvokeModel",
        "bedrock:InvokeModelWithResponseStream"
      ],
      "Resource": [
        "arn:aws:bedrock:ap-southeast-2:<ACCOUNT_ID>:inference-profile/apac.amazon.nova-micro-v1:0",
        "arn:aws:bedrock:*::foundation-model/amazon.nova-micro-v1:0"
      ]
    }
  ]
}
```
*(Ensure `AWSLambdaBasicExecutionRole` is also attached for CloudWatch Logs. Note: Both the `inference-profile` ARN in `ap-southeast-2` and the `foundation-model` wildcard-region ARN are required for Bedrock APAC cross-region inference profiles.)*

## 3. AWS Lambda (`campusloop-api`)
1. Open **Lambda → `campusloop-api`** in `ap-southeast-2` (Runtime: **Python 3.12**).
2. Copy the entire contents of `backend/lambda_function.py` into `lambda_function.py` in the Lambda Console editor and click **Deploy**.
3. Set **Environment variables**:
   - `TABLE_NAME` = `CampusLoop`
   - `BEDROCK_MODEL_ID` = `apac.amazon.nova-micro-v1:0` (or `amazon.nova-micro-v1:0` for direct Sydney in-region invocation)
   - `BEDROCK_REGION` = `ap-southeast-2`
   - `AI_ENABLED` = `true`
4. Set **Timeout** to **15 seconds** (allows Bedrock Converse calls to complete cleanly).

## 4. Amazon API Gateway (`campusloop-http-api`)
1. Open **API Gateway → `campusloop-http-api`** in `ap-southeast-2` (HTTP API, Payload format version **2.0**).
2. Ensure routes point to `campusloop-api`:
   - `GET /health`
   - `GET /listings`, `POST /listings`
   - `POST /match`
   - `GET /requests`, `POST /requests`
   - `GET /notifications`, `POST /notifications/read`
   - `GET /connections`, `POST /connections`, `POST /connections/unlock`
   - `GET /stats`
3. Configure **CORS**:
   - Allow-Origin: `*` (or your deployed frontend origin)
   - Allow-Methods: `GET, POST, OPTIONS`
   - Allow-Headers: `Content-Type, Authorization`
4. **Limit Public API Usage**: Under **Throttling** on the `$default` stage, set Rate limit `10` requests/sec and Burst `20`.

## 5. Seed Synthetic Demo Data
From a machine with AWS CLI credentials configured for `ap-southeast-2`:
```bash
pip install boto3
python backend/seed.py
```

## 6. Frontend Build & Connection
You can either:
- **Runtime switch**: Open the **Settings** tab in the running app, select **AWS Mode**, paste your `campusloop-http-api` Invoke URL (`https://<api-id>.execute-api.ap-southeast-2.amazonaws.com`), and click **Save & Apply Configuration**.
- **Production build**:
  ```bash
  cd frontend
  echo "VITE_API_BASE_URL=https://<api-id>.execute-api.ap-southeast-2.amazonaws.com" > .env
  npm install
  npm run build
  ```
  Upload `frontend/dist/` to Amazon S3 + CloudFront or AWS Amplify Hosting.

## 7. Disable / Teardown After Demonstration
To prevent unexpected usage after the hackathon:
1. **Quick disable**: In `campusloop-http-api`, set stage throttling to `0` or delete the `$default` stage, or set Lambda `AI_ENABLED=false` and Reserved Concurrency to `0`.
2. **Full cleanup**: Delete `campusloop-http-api`, `campusloop-api`, and `CampusLoop`.
