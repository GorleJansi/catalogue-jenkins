# SonarQube Incident Examples In Jenkins

These examples are useful for interview explanation and real Jenkins troubleshooting.

## Incident 1: Quality Gate Stage Timed Out

### Situation

A Jenkins pipeline completed the SonarScanner command, but it remained in the `Quality Gate` stage until timeout.

Pipeline example:

```groovy
stage('SonarQube Analysis') {
    steps {
        withSonarQubeEnv('SonarQube-Prod') {
            sh 'mvn sonar:sonar -Dsonar.projectKey=customer-service'
        }
    }
}

stage('Quality Gate') {
    steps {
        timeout(time: 10, unit: 'MINUTES') {
            waitForQualityGate abortPipeline: true
        }
    }
}
```

### Meaning

The scanner finished, but Jenkins did not receive the Quality Gate result from SonarQube.

Normal flow:

```text
Jenkins agent runs scanner
        |
        v
Scanner sends report to SonarQube
        |
        v
SonarQube processes report
        |
        v
SonarQube sends webhook to Jenkins
        |
        v
Jenkins Quality Gate stage gets PASS/FAIL result
```

Broken flow:

```text
Scanner completed
        |
        v
SonarQube processed report
        |
        v
Webhook could not reach Jenkins
        |
        v
waitForQualityGate kept waiting
        |
        v
Stage timed out
```

### Step 1: Check Jenkins Console Output

Open the failed Jenkins build:

```text
Jenkins
        |
        v
Job
        |
        v
Failed build number
        |
        v
Console Output
```

Look for scanner success:

```text
ANALYSIS SUCCESSFUL
```

Also look for the SonarQube background task URL:

```text
More about the report processing at:
http://SONARQUBE_URL/api/ce/task?id=AXxxxx
```

If the scanner completed successfully, the issue is usually after report upload.

### Step 2: Check SonarQube Background Task

Open SonarQube UI:

```text
SonarQube
        |
        v
Project
        |
        v
Administration
        |
        v
Background Tasks
```

Check the latest analysis task.

Possible statuses:

| Status | Meaning |
| --- | --- |
| `SUCCESS` | SonarQube processed the report correctly |
| `FAILED` | SonarQube failed while processing the report |
| `PENDING` | Report is waiting to be processed |
| `IN_PROGRESS` | Report is still being processed |

If background task is `SUCCESS` but Jenkins is still waiting, check webhook delivery.

### Step 3: Check SonarQube Webhook Delivery

Open SonarQube UI:

```text
SonarQube
        |
        v
Administration
        |
        v
Configuration
        |
        v
Webhooks
        |
        v
Open Jenkins webhook
        |
        v
Recent deliveries
```

Webhook URL should be:

```text
http://JENKINS_URL/sonarqube-webhook/
```

Important:

- Keep the final `/` at the end.
- Use the Jenkins URL that SonarQube can reach.
- If Jenkins is behind a reverse proxy, the proxy must route `/sonarqube-webhook/` to Jenkins.

Webhook delivery result examples:

| Result | Meaning |
| --- | --- |
| `200` or `204` | Webhook reached Jenkins |
| `404` | Wrong URL or Jenkins endpoint not available |
| `403` | Proxy/security/authentication issue |
| Connection refused | Jenkins host or port is not reachable |
| Timeout | Network, firewall, security group, or proxy issue |

### Step 4: Test From SonarQube Server

SSH into the SonarQube server.

Test Jenkins access:

```bash
curl -v http://JENKINS_URL/login
```

Test webhook endpoint:

```bash
curl -v -X POST http://JENKINS_URL/sonarqube-webhook/
```

You are mainly checking whether the SonarQube server can reach Jenkins.

If this times out, check:

- Jenkins security group
- SonarQube outbound rules
- network ACLs
- reverse proxy route
- load balancer listener rules
- Jenkins private/public URL

### Step 5: Fix

Common fixes:

- Correct the webhook URL in SonarQube.
- Add the missing trailing `/`.
- Allow SonarQube to reach Jenkins on port `8080`, `80`, or `443`.
- Route `/sonarqube-webhook/` correctly through the reverse proxy.
- Confirm the SonarQube Scanner for Jenkins plugin is installed.
- Confirm `waitForQualityGate` is used after the scanner stage.

### Step 6: Verify

After fixing:

1. Retest webhook delivery from SonarQube UI.
2. Rerun the Jenkins pipeline.
3. Confirm Jenkins leaves the `Quality Gate` stage quickly.
4. Confirm the pipeline continues if Quality Gate passes.
5. Confirm the pipeline stops if Quality Gate fails.

### Interview Explanation

```text
In one Jenkins pipeline, the scanner command completed successfully, but the pipeline waited in the Quality Gate stage until timeout.

I first checked Jenkins logs and confirmed the scanner had uploaded the analysis report.

Then I checked the SonarQube background task and confirmed that the analysis had completed successfully on the SonarQube side.

After that, I checked SonarQube webhook deliveries and found that SonarQube could not reach the Jenkins callback URL.

The issue was not with the scanner. The issue was that /sonarqube-webhook/ was not reachable through the reverse proxy or network path.

We fixed the route and allowed SonarQube to call the Jenkins webhook endpoint.

After retesting and rerunning the pipeline, Jenkins immediately received the PASS/FAIL Quality Gate result and no longer waited until timeout.
```

## Incident 2: SonarQube Coverage Showed 0%

### Situation

The Jenkins pipeline completed successfully, unit tests ran, but SonarQube showed:

```text
Coverage: 0%
```

### Meaning

SonarQube did not import the coverage report.

This does not always mean tests failed.

It usually means one of these happened:

- coverage report was not generated
- coverage report path was wrong
- scanner ran before coverage report generation
- report was generated in a different workspace or container
- scanner property was missing or incorrect

### Normal Coverage Flow

For a Java Maven project using JaCoCo:

```text
Jenkins agent runs unit tests
        |
        v
JaCoCo generates XML coverage report
        |
        v
SonarScanner runs after report generation
        |
        v
Scanner sends report path to SonarQube
        |
        v
SonarQube imports coverage
```

Common JaCoCo XML report path:

```text
target/site/jacoco/jacoco.xml
```

### Step 1: Confirm Unit Tests Ran

Check Jenkins console output.

For Maven, look for:

```text
Tests run:
BUILD SUCCESS
```

Example command:

```bash
mvn test
```

If tests did not run, fix the test stage first.

### Step 2: Check JaCoCo XML Report Exists

On the Jenkins agent workspace, check:

```bash
pwd
ls -l target/site/jacoco/jacoco.xml
```

If the file exists, SonarQube can import it if the path is correct.

If the file does not exist, generate the coverage report before running analysis.

Example:

```bash
mvn clean test jacoco:report
```

If the project does not have JaCoCo configured in `pom.xml`, configure the JaCoCo Maven plugin first.

### Step 3: Check Scanner Property

For JaCoCo XML coverage, use:

```bash
-Dsonar.coverage.jacoco.xmlReportPaths=target/site/jacoco/jacoco.xml
```

Example:

```bash
mvn sonar:sonar \
  -Dsonar.projectKey=customer-service \
  -Dsonar.coverage.jacoco.xmlReportPaths=target/site/jacoco/jacoco.xml
```

If the path is wrong, SonarQube analysis can complete but coverage may show `0%`.

### Step 4: Check Pipeline Order

Wrong order:

```text
SonarQube Analysis
        |
        v
Unit Test
        |
        v
Coverage Report
```

Correct order:

```text
Unit Test
        |
        v
Coverage Report
        |
        v
SonarQube Analysis
```

SonarQube analysis must run after tests and coverage report generation.

### Step 5: Correct Jenkinsfile Example

```groovy
stage('Unit Test And Coverage') {
    steps {
        sh 'mvn clean test jacoco:report'
        sh 'ls -l target/site/jacoco/jacoco.xml'
    }
}

stage('SonarQube Analysis') {
    steps {
        withSonarQubeEnv('SonarQube-Prod') {
            sh '''
                mvn sonar:sonar \
                  -Dsonar.projectKey=customer-service \
                  -Dsonar.coverage.jacoco.xmlReportPaths=target/site/jacoco/jacoco.xml
            '''
        }
    }
}
```

### Step 6: Verify

After fixing:

1. Rerun the Jenkins pipeline.
2. Confirm unit tests ran.
3. Confirm `target/site/jacoco/jacoco.xml` exists before scanner starts.
4. Confirm SonarScanner logs do not complain about missing coverage report.
5. Open SonarQube project dashboard.
6. Confirm coverage is no longer `0%`.

### Interview Explanation

```text
In one Jenkins pipeline, SonarQube showed 0% coverage even though unit tests were passing.

I first checked Jenkins logs and confirmed the unit tests had run successfully.

Then I checked the Jenkins workspace and verified whether the JaCoCo XML report existed.

I found that the report path or pipeline order was wrong. The SonarQube analysis was not reading the generated coverage report correctly.

I corrected the JaCoCo XML report path and made sure the scanner ran only after the test and coverage generation stage.

After rerunning the pipeline, SonarQube imported the coverage correctly and the coverage percentage appeared in the project dashboard.
```

## Quick Diagnosis Table

| Symptom | First thing to check | Likely problem |
| --- | --- | --- |
| `Quality Gate` waits until timeout | SonarQube webhook deliveries | Jenkins callback URL is not reachable |
| Scanner says `ANALYSIS SUCCESSFUL` but Jenkins waits | Background task and webhook | Webhook or reverse proxy issue |
| SonarQube shows `0%` coverage | JaCoCo XML file in workspace | Report missing or wrong path |
| Tests pass but coverage is `0%` | Pipeline order | Scanner ran before report generation |

