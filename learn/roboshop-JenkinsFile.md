# Roboshop Jenkinsfile Example

Jenkins is an open-source automation server that we use to implement CI/CD pipelines. The Jenkins controller manages configuration, triggers, credentials, build queues, agents and build history. Agents perform the actual build, test and deployment operations. A node is a machine in the Jenkins environment, while an executor is an execution slot on that node. When a build receives an available executor, Jenkins creates or uses a workspace where it checks out and processes the application code. A job is the pipeline definition, a build is one execution of that job, stages are logical pipeline sections, and steps are the individual commands. We use parameters to accept build-time input, environment variables to pass values between pipeline operations, artifacts to preserve build outputs, and plugins to integrate Jenkins with tools such as Git, Maven, Docker, SonarQube and Kubernetes. Jenkins configuration and persistent controller data are stored under `$JENKINS_HOME`.

## Important Jenkins Terms

| Term | Meaning |
| --- | --- |
| Job | Pipeline definition, such as `roboshop-pipeline` |
| Build | One execution of a job, such as `Build #48` |
| Agent | Machine that performs the build work |
| Node | Machine inside the Jenkins environment |
| Executor | Execution slot on a node |
| Workspace | Directory where Jenkins checks out and processes application code |
| Stage | Logical section of the pipeline |
| Step | Individual command inside a stage |
| Artifact | Important build output preserved after execution |

## Correct Jenkinsfile

```groovy
pipeline {
    agent {
        label 'AGENT-1'
    }

    tools {
        jdk 'JDK-17'
        maven 'Maven-3.9'
    }

    environment {
        APP_NAME = 'roboshop'
        ECR_REGISTRY = '704887592073.dkr.ecr.us-east-1.amazonaws.com'
    }

    parameters {
        choice(
            name: 'ENVIRONMENT',
            choices: ['dev', 'prod', 'test'],
            description: 'Select environment'
        )

        string(
            name: 'IMAGE_TAG',
            defaultValue: '',
            description: 'Leave empty to use the Jenkins build number'
        )
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Build') {
            steps {
                sh 'mvn clean package'
            }
        }

        stage('Test') {
            steps {
                sh 'mvn test'
            }
        }

        stage('Docker Build') {
            steps {
                script {
                    env.VERSION = params.IMAGE_TAG?.trim() ? params.IMAGE_TAG.trim() : env.BUILD_NUMBER
                    env.IMAGE_REPOSITORY = "${env.ECR_REGISTRY}/${params.ENVIRONMENT}/${env.APP_NAME}"
                    env.IMAGE_FULL_NAME = "${env.IMAGE_REPOSITORY}:${env.VERSION}"
                }

                sh "docker build -t ${env.IMAGE_FULL_NAME} ."
            }
        }

        stage('Archive') {
            steps {
                archiveArtifacts(
                    artifacts: 'target/*.jar',
                    fingerprint: true
                )
            }
        }

        stage('Deploy') {
            steps {
                echo """
                    Deploying ${env.APP_NAME}:${env.VERSION}
                    Environment: ${params.ENVIRONMENT}
                    Jenkins Build number: ${env.BUILD_NUMBER}
                """

                sh """
                    helm upgrade --install ${env.APP_NAME} ./helm \
                      --namespace ${params.ENVIRONMENT} \
                      --set image.repository=${env.IMAGE_REPOSITORY} \
                      --set image.tag=${env.VERSION}
                """
            }
        }
    }
}
```

## What This Pipeline Does

| Stage | Purpose |
| --- | --- |
| `Checkout` | Uses Jenkins UI SCM configuration and checks out code with `checkout scm` |
| `Build` | Runs Maven package command |
| `Test` | Runs Maven test command |
| `Docker Build` | Builds Docker image and chooses image tag |
| `Archive` | Saves generated JAR files as Jenkins artifacts |
| `Deploy` | Deploys the application using Helm |

## Parameters

| Parameter | Example | Purpose |
| --- | --- | --- |
| `ENVIRONMENT` | `dev` | Selects deployment environment |
| `IMAGE_TAG` | `v1.0.0` | Optional image tag |

Access parameters using:

```groovy
params.ENVIRONMENT
params.IMAGE_TAG
```

## Environment Variables

| Variable | Purpose |
| --- | --- |
| `APP_NAME` | Application name |
| `ECR_REGISTRY` | ECR registry URL |
| `BUILD_NUMBER` | Jenkins build number |
| `VERSION` | Final image version |
| `IMAGE_REPOSITORY` | Full Docker image repository without tag |
| `IMAGE_FULL_NAME` | Full Docker image name with tag |

Access environment variables using:

```groovy
env.APP_NAME
env.BUILD_NUMBER
env.VERSION
```

## Jenkins Tools And Install Automatically

Jenkins tools are configured in:

```text
Manage Jenkins → Tools
```

Example tool configuration:

| Tool | Jenkins tool name | Install automatically |
| --- | --- | --- |
| JDK | `JDK-17` | Enabled |
| Maven | `Maven-3.9` | Enabled |

Then use the same names in the Jenkinsfile:

```groovy
tools {
    jdk 'JDK-17'
    maven 'Maven-3.9'
}
```

Because the job runs on `AGENT-1`, Jenkins makes these tools available on `AGENT-1`.

This works well for tools like:

- JDK
- Maven
- Gradle
- NodeJS, if the NodeJS plugin is installed

## Important Docker Note

For Docker commands, the agent still needs Docker available.

Your error:

```text
docker: command not found
```

means the `docker` command is missing on `AGENT-1`.

Even if Jenkins stores credentials correctly, this command still needs Docker installed:

```bash
docker login -u "$DOCKER_USER" --password-stdin
```

In real production Jenkins agents, Docker is usually handled by one of these methods:

- install Docker CLI and Docker engine on the agent machine
- use an agent image that already contains Docker CLI
- use a Kubernetes agent pod with the required tools inside the container

Do not depend only on Jenkins credentials or plugins to provide the Docker command.

## Image Tag Logic

```groovy
env.VERSION = params.IMAGE_TAG?.trim() ? params.IMAGE_TAG.trim() : env.BUILD_NUMBER
```

Meaning:

- If `IMAGE_TAG` has a value, Jenkins uses that value.
- If `IMAGE_TAG` is empty, Jenkins uses `BUILD_NUMBER`.

Example:

| `IMAGE_TAG` input | Final `VERSION` |
| --- | --- |
| `v1.0.0` | `v1.0.0` |
| empty | Jenkins build number, such as `48` |

## Important Corrections

| Wrong | Correct |
| --- | --- |
| `environement` | `environment` |
| `APP_NAME = roboshop` | `APP_NAME = 'roboshop'` |
| `archieveArtifacts` | `archiveArtifacts` |
| `REGISTRY` | `ECR_REGISTRY` |
| `VERSION` | `env.VERSION` |
| `docker build -t image` | `docker build -t image .` |
| expecting credentials to install Docker | install Docker on the agent or use an agent image with Docker |

## Easy Sentence To Remember

Parameters are values selected before the build starts.

Environment variables are values used while the build is running.

Artifacts are build outputs saved after the build finishes.
