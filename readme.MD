# Catalogue Service

This is a Node.js product catalogue REST API used for Jenkins pipeline, Jest coverage, and SonarQube quality-gate practice.

## File Guide

| File or directory | What it does |
| --- | --- |
| `__mocks__/` | Stores optional fake MongoDB test helpers. The current tests inject a mock collection directly, so they do not need a real MongoDB server. |
| `__mocks__/mongodb.js.js` | Example MongoDB client mock kept for practice/reference. |
| `db/` | Stores sample product data for local practice or seed/reference data. |
| `db/products.json` | Contains sample product records for catalogue practice. |
| `Dockerfile` | Builds a Docker image for the Node.js catalogue service. It installs dependencies and starts `server.js`. |
| `Jenkinsfile` | Defines the Jenkins CI pipeline. It reads the application version, installs dependencies, runs unit tests, sends analysis to SonarQube, checks the Quality Gate, and cleans the workspace. |
| `index.js` | Application entry point. It starts the HTTP server using the application exported from `server.js`. |
| `jest.config.js` | Jest test configuration. It sets the Node.js test environment and enables coverage collection. |
| `package.json` | Node.js project metadata. It defines dependencies, dev dependencies, and commands like `npm test` and `npm run coverage`. |
| `readme.MD` | Project documentation. It explains the files, run commands, test commands, Docker usage, and Jenkins notes. |
| `server.js` | Main application logic. It creates the Express API and defines routes for `/health`, `/products`, `/product/:sku`, `/products/:cat`, `/categories`, and `/search/:text`. |
| `server.test.js` | Jest and Supertest test cases for the catalogue API endpoints. |
| `sonar-project.properties` | SonarQube scanner configuration for code quality analysis and JavaScript coverage reports. |

## Jenkins Pipeline Workflow

GitHub sends push events to Jenkins through `/github-webhook/`. Jenkins schedules this job when the push contains a new file change on the configured `main` branch.

The pipeline runs in this order:

1. Jenkins allocates the agent

The job runs on a Jenkins agent with this label:

```groovy
agent {
    node {
        label 'AGENT-1'
    }
}
```

`AGENT-1` must have Node.js and npm available because the pipeline runs `npm install` and `npm test`.

2. Jenkins loads pipeline environment values

The pipeline defines common values used during the build:

```groovy
COURSE = "Jenkins"
ACC_ID = "704887592073"
PROJECT = "roboshop"
COMPONENT = "catalogue"
```

These values help identify the project and component during pipeline execution.

3. Jenkins applies pipeline options

```groovy
timeout(time: 10, unit: 'MINUTES')
disableConcurrentBuilds()
```

The timeout prevents stuck builds from running forever. `disableConcurrentBuilds()` prevents two builds of the same job from running at the same time.

4. Read Version

```groovy
def packageJSON = readJSON file: 'package.json'
appVersion = packageJSON.version
```

This stage reads the version from `package.json` and stores it in `appVersion`.

Example:

```json
"version": "1.1.0"
```

The pipeline prints:

```text
app version: 1.1.0
```

5. Install Dependencies

```bash
npm install --include=dev
```

This installs production and development dependencies. Development dependencies are needed because Jest and Supertest are used during the test stage.

6. Unit Test

```bash
npm test
```

This runs:

```bash
jest --coverage --forceExit
```

Jest runs the test cases and creates a coverage report under `coverage/`.

7. Sonar Scan

```groovy
SCANNER_HOME = tool 'sonar-8.0'
```

Jenkins gets the SonarScanner installation path from the configured Jenkins tool named `sonar-8.0`.

```groovy
withSonarQubeEnv('sonar-server') {
    sh "${SCANNER_HOME}/bin/sonar-scanner"
}
```

Jenkins loads the SonarQube server URL and token from the configured SonarQube server named `sonar-server`, then runs the scanner.

The scanner reads:

```text
sonar-project.properties
```

It sends source-code analysis, test-file information, and JavaScript coverage data to SonarQube.

8. Quality Gate

```groovy
waitForQualityGate abortPipeline: true
```

Jenkins waits for SonarQube to finish checking the project against the Quality Gate rules.

If the Quality Gate fails, the Jenkins build fails. This stops bad code from passing the CI pipeline.

9. Post Actions

The `post` section runs after the stages finish:

```groovy
always {
    cleanWs()
}
```

`cleanWs()` removes the Jenkins workspace after the build, so the next build starts from a clean directory.

The pipeline also prints different messages for success, failure, and aborted builds.

## Jenkins Requirements

Before running this pipeline, configure these in Jenkins:

| Requirement | Why it is needed |
| --- | --- |
| Agent label `AGENT-1` | The pipeline is configured to run on this Jenkins agent. |
| Node.js and npm on `AGENT-1` | Required for `npm install` and `npm test`. |
| Pipeline Utility Steps plugin | Required for `readJSON`. |
| SonarQube Scanner plugin | Required for `withSonarQubeEnv` and `waitForQualityGate`. |
| SonarScanner tool named `sonar-8.0` | Required by `SCANNER_HOME = tool 'sonar-8.0'`. |
| SonarQube server named `sonar-server` | Required by `withSonarQubeEnv('sonar-server')`. |
| Workspace Cleanup plugin | Required for `cleanWs()`. |
| SonarQube webhook to Jenkins | Required for Quality Gate callback. Use `http://<jenkins-url>/sonarqube-webhook/`. |

## Package Scripts

`package.json` cannot contain comments because it must stay valid JSON. These are the meanings of the script commands:

```json
"scripts": {
  "test": "jest --coverage --forceExit",
  "coverage": "jest --coverage --coverageReporters=lcov --forceExit"
}
```

| Script | Command | What it does |
| --- | --- | --- |
| `npm test` | `jest --coverage --forceExit` | Runs all Jest test cases and creates a coverage report. `--forceExit` makes Jest stop after the tests finish, which helps when database, Redis, or server connections keep the process open. |
| `npm run coverage` | `jest --coverage --coverageReporters=lcov --forceExit` | Runs tests and creates an LCOV coverage file at `coverage/lcov.info`. SonarQube reads this file using `sonar.javascript.lcov.reportPaths=coverage/lcov.info`. |

## Run Locally

```bash
npm install --include=dev
node server.js
```

By default, the service expects MongoDB at:

```text
mongodb://mongodb:27017/catalogue
```

Override it with:

```bash
export MONGO_URL="mongodb://localhost:27017/catalogue"
```

Open:

```text
http://localhost:8080/health
http://localhost:8080/products
```

## Run Tests

```bash
npm test
```

To generate the LCOV report used by SonarQube:

```bash
npm run coverage
```

## Build Docker Image

```bash
docker build -t catalogue:local .
docker run --rm -p 8080:8080 catalogue:local
```

## SonarScanner Tool In Jenkins

When a Jenkinsfile uses:

```groovy
SCANNER_HOME = tool 'sonar-8.0'
```

`sonar-8.0` must be configured in Jenkins:

```text
Manage Jenkins -> Tools -> SonarQube Scanner installations
```

Example:

```text
Name: sonar-8.0
Install automatically: enabled
Version: select the SonarScanner version
```

This Jenkins tool entry stores the SonarScanner installation path in `SCANNER_HOME`.

Example path:

```text
/var/lib/jenkins/tools/hudson.plugins.sonar.SonarRunnerInstallation/sonar-8.0
```

Then the pipeline can run:

```groovy
sh "${SCANNER_HOME}/bin/sonar-scanner"
```

Why this is needed:

- Jenkins stores the tool configuration.
- The Jenkins agent runs the build.
- The scanner binary must be available on the agent during the build.
- If `Install automatically` is enabled, Jenkins downloads and prepares the scanner for that agent.
- If `Install automatically` is disabled, install SonarScanner manually on the agent and configure that path in Jenkins.

For practice, enable `Install automatically`. In production, many teams build a custom Jenkins agent image that already includes `node`, `npm`, `sonar-scanner`, and image-build tools such as Kaniko or BuildKit.
