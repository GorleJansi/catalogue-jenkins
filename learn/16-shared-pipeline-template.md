# Shared Jenkins Pipeline Template

## What This Means

A shared Jenkins pipeline template means multiple services use the same pipeline flow.

Example services:

- Java service
- NodeJS service
- Python service

The stages are the same, but values are different.

Common stages:

```text
Checkout
        |
        v
Build and test
        |
        v
SonarQube analysis
        |
        v
Quality Gate
        |
        v
Docker build
        |
        v
Push image to ECR
        |
        v
Deploy
```

If the Quality Gate fails, the pipeline stops.

If the Quality Gate passes, Jenkins continues to Docker build, ECR push, and deploy.

## Why Parameters Are Needed

After Quality Gate, each service can have different values:

- Git repository
- build command
- SonarQube project key
- coverage report path
- Docker image name
- ECR repository
- Dockerfile path
- deploy command

So the shared pipeline keeps the same logic, and Jenkins parameters provide service-specific values.

```text
Same pipeline logic
        |
        v
Different parameter values
        |
        v
Different Java, NodeJS, and Python services can use it
```

## Jenkins UI Setup

Create a Pipeline job:

```text
Jenkins Dashboard
        |
        v
New Item
        |
        v
Enter name: shared-service-pipeline
        |
        v
Select Pipeline
        |
        v
OK
```

Enable parameters:

```text
Configure
        |
        v
This project is parameterized
```

Add these parameters in Jenkins UI.

| Parameter | Type | Example value |
| --- | --- | --- |
| `SERVICE_TYPE` | Choice Parameter | `java`, `nodejs`, `python` |
| `GIT_REPO` | String Parameter | `https://github.com/company/customer-service.git` |
| `GIT_BRANCH` | String Parameter | `main` |
| `PROJECT_KEY` | String Parameter | `customer-service` |
| `TEST_COMMAND` | String Parameter | `mvn clean test jacoco:report` |
| `SONAR_COMMAND` | String Parameter | `mvn sonar:sonar` |
| `SONAR_EXTRA_ARGS` | String Parameter | `-Dsonar.coverage.jacoco.xmlReportPaths=target/site/jacoco/jacoco.xml` |
| `AWS_REGION` | String Parameter | `us-east-1` |
| `ECR_REGISTRY` | String Parameter | `123456789012.dkr.ecr.us-east-1.amazonaws.com` |
| `ECR_REPOSITORY` | String Parameter | `customer-service` |
| `IMAGE_NAME` | String Parameter | `customer-service` |
| `DOCKERFILE_PATH` | String Parameter | `Dockerfile` |
| `DOCKER_CONTEXT` | String Parameter | `.` |
| `DEPLOY_COMMAND` | Text Parameter | `helm upgrade --install customer-service ./helm/customer-service --namespace dev --set image.tag=$BUILD_NUMBER` |

## Complete Pipeline Script

Add this in the Pipeline script area:

```text
Configure
        |
        v
Pipeline
        |
        v
Definition: Pipeline script
```

Pipeline:

```groovy
pipeline {
    agent {
        label 'AGENT-1'
    }

    options {
        timestamps()
    }

    stages {
        stage('Show Inputs') {
            steps {
                echo "Service type: ${params.SERVICE_TYPE}"
                echo "Git repo: ${params.GIT_REPO}"
                echo "Git branch: ${params.GIT_BRANCH}"
                echo "SonarQube project key: ${params.PROJECT_KEY}"
                echo "ECR image: ${params.ECR_REGISTRY}/${params.ECR_REPOSITORY}:${env.BUILD_NUMBER}"
            }
        }

        stage('Checkout') {
            steps {
                git branch: "${params.GIT_BRANCH}", url: "${params.GIT_REPO}"
            }
        }

        stage('Build And Test') {
            steps {
                sh "${params.TEST_COMMAND}"
            }
        }

        stage('SonarQube Analysis') {
            steps {
                withSonarQubeEnv('SonarQube-Prod') {
                    sh """
                        ${params.SONAR_COMMAND} \
                          -Dsonar.projectKey=${params.PROJECT_KEY} \
                          ${params.SONAR_EXTRA_ARGS}
                    """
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

        stage('Docker Build') {
            steps {
                sh """
                    docker build \
                      -t ${params.IMAGE_NAME}:${env.BUILD_NUMBER} \
                      -f ${params.DOCKERFILE_PATH} \
                      ${params.DOCKER_CONTEXT}
                """
            }
        }

        stage('Login To ECR') {
            steps {
                sh """
                    aws ecr get-login-password --region ${params.AWS_REGION} |
                    docker login --username AWS --password-stdin ${params.ECR_REGISTRY}
                """
            }
        }

        stage('Push To ECR') {
            steps {
                sh """
                    docker tag \
                      ${params.IMAGE_NAME}:${env.BUILD_NUMBER} \
                      ${params.ECR_REGISTRY}/${params.ECR_REPOSITORY}:${env.BUILD_NUMBER}

                    docker push \
                      ${params.ECR_REGISTRY}/${params.ECR_REPOSITORY}:${env.BUILD_NUMBER}
                """
            }
        }

        stage('Deploy') {
            steps {
                sh "${params.DEPLOY_COMMAND}"
            }
        }
    }

    post {
        success {
            echo "Pipeline completed successfully."
        }

        failure {
            echo "Pipeline failed. Check the failed stage in console output."
        }
    }
}
```

For a private Git repository, add a Jenkins credential ID:

```groovy
git branch: "${params.GIT_BRANCH}",
    credentialsId: 'github-token',
    url: "${params.GIT_REPO}"
```

## What Happens After Quality Gate?

This line controls the gate:

```groovy
waitForQualityGate abortPipeline: true
```

If Quality Gate fails:

```text
Quality Gate FAIL
        |
        v
Pipeline stops
        |
        v
Docker build, ECR push, and deploy do not run
```

If Quality Gate passes:

```text
Quality Gate PASS
        |
        v
Docker Build stage runs
        |
        v
Login To ECR stage runs
        |
        v
Push To ECR stage runs
        |
        v
Deploy stage runs
```

## Java Service Example Values

Use these values when clicking `Build with Parameters`.

| Parameter | Value |
| --- | --- |
| `SERVICE_TYPE` | `java` |
| `GIT_REPO` | `https://github.com/company/customer-service.git` |
| `GIT_BRANCH` | `main` |
| `PROJECT_KEY` | `customer-service` |
| `TEST_COMMAND` | `mvn clean test jacoco:report` |
| `SONAR_COMMAND` | `mvn sonar:sonar` |
| `SONAR_EXTRA_ARGS` | `-Dsonar.coverage.jacoco.xmlReportPaths=target/site/jacoco/jacoco.xml` |
| `AWS_REGION` | `us-east-1` |
| `ECR_REGISTRY` | `123456789012.dkr.ecr.us-east-1.amazonaws.com` |
| `ECR_REPOSITORY` | `customer-service` |
| `IMAGE_NAME` | `customer-service` |
| `DOCKERFILE_PATH` | `Dockerfile` |
| `DOCKER_CONTEXT` | `.` |
| `DEPLOY_COMMAND` | `helm upgrade --install customer-service ./helm/customer-service --namespace dev --set image.repository=123456789012.dkr.ecr.us-east-1.amazonaws.com/customer-service --set image.tag=$BUILD_NUMBER` |

## NodeJS Service Example Values

| Parameter | Value |
| --- | --- |
| `SERVICE_TYPE` | `nodejs` |
| `GIT_REPO` | `https://github.com/company/payment-service.git` |
| `GIT_BRANCH` | `main` |
| `PROJECT_KEY` | `payment-service` |
| `TEST_COMMAND` | `npm ci && npm test -- --coverage` |
| `SONAR_COMMAND` | `sonar-scanner` |
| `SONAR_EXTRA_ARGS` | `-Dsonar.javascript.lcov.reportPaths=coverage/lcov.info` |
| `AWS_REGION` | `us-east-1` |
| `ECR_REGISTRY` | `123456789012.dkr.ecr.us-east-1.amazonaws.com` |
| `ECR_REPOSITORY` | `payment-service` |
| `IMAGE_NAME` | `payment-service` |
| `DOCKERFILE_PATH` | `Dockerfile` |
| `DOCKER_CONTEXT` | `.` |
| `DEPLOY_COMMAND` | `helm upgrade --install payment-service ./helm/payment-service --namespace dev --set image.repository=123456789012.dkr.ecr.us-east-1.amazonaws.com/payment-service --set image.tag=$BUILD_NUMBER` |

## Python Service Example Values

| Parameter | Value |
| --- | --- |
| `SERVICE_TYPE` | `python` |
| `GIT_REPO` | `https://github.com/company/report-service.git` |
| `GIT_BRANCH` | `main` |
| `PROJECT_KEY` | `report-service` |
| `TEST_COMMAND` | `pip install -r requirements.txt && pytest --cov=. --cov-report=xml` |
| `SONAR_COMMAND` | `sonar-scanner` |
| `SONAR_EXTRA_ARGS` | `-Dsonar.python.coverage.reportPaths=coverage.xml` |
| `AWS_REGION` | `us-east-1` |
| `ECR_REGISTRY` | `123456789012.dkr.ecr.us-east-1.amazonaws.com` |
| `ECR_REPOSITORY` | `report-service` |
| `IMAGE_NAME` | `report-service` |
| `DOCKERFILE_PATH` | `Dockerfile` |
| `DOCKER_CONTEXT` | `.` |
| `DEPLOY_COMMAND` | `helm upgrade --install report-service ./helm/report-service --namespace dev --set image.repository=123456789012.dkr.ecr.us-east-1.amazonaws.com/report-service --set image.tag=$BUILD_NUMBER` |

## Tools Needed On Jenkins Agent

The Jenkins agent must have the tools used by the selected service.

Common tools:

- Git
- Docker
- AWS CLI
- Helm or kubectl
- Java and Maven for Java services
- NodeJS and npm for NodeJS services
- Python, pip, pytest, and coverage tools for Python services
- SonarScanner CLI for NodeJS and Python services

For Java Maven services, `mvn sonar:sonar` can run the SonarQube analysis without a separate `sonar-scanner` command.

## Important Jenkins And AWS Requirements

- Jenkins must have the SonarQube Scanner for Jenkins plugin.
- Jenkins must have a SonarQube server named `SonarQube-Prod` under `Manage Jenkins -> System`.
- SonarQube webhook must call `http://JENKINS_URL/sonarqube-webhook/`.
- The Jenkins agent must have permission to push to the ECR repositories.
- The ECR repositories must already exist, or the pipeline must create them before pushing.
- The deployment command must match the target platform, such as Helm, kubectl, or another deploy tool.

## Interview Explanation

```text
We used a shared Jenkins pipeline template so Java, NodeJS, and Python services followed the same CI/CD flow.

The common pipeline handled checkout, build and test, SonarQube analysis, Quality Gate, Docker build, ECR push, and deployment.

Each service supplied its own parameters, such as Git repository, SonarQube project key, test command, Docker image name, ECR repository, and deploy command.

If the Quality Gate failed, abortPipeline stopped the pipeline and Docker/ECR/deploy stages did not run.

If the Quality Gate passed, the same pipeline continued with the service-specific Docker image, ECR repository, and deployment command.
```
