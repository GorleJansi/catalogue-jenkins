# Jenkins Plugin Example

## Complete Pipeline Example

```groovy
pipeline {
    agent {
        label 'linux-agent'
    }

    triggers {
        githubPush()
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Build and Test') {
            steps {
                sh 'mvn clean test package'
            }
        }

        stage('Test Report') {
            steps {
                junit 'target/surefire-reports/*.xml'
            }
        }

        stage('Docker Build') {
            steps {
                sh 'docker build -t company/app:${BUILD_NUMBER} .'
            }
        }

        stage('Docker Push') {
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: 'docker-registry-credentials',
                        usernameVariable: 'DOCKER_USER',
                        passwordVariable: 'DOCKER_PASSWORD'
                    )
                ]) {
                    sh '''
                        echo "$DOCKER_PASSWORD" |
                        docker login \
                          --username "$DOCKER_USER" \
                          --password-stdin \
                          registry.example.com

                        docker tag company/app:${BUILD_NUMBER} \
                          registry.example.com/company/app:${BUILD_NUMBER}

                        docker push \
                          registry.example.com/company/app:${BUILD_NUMBER}
                    '''
                }
            }
        }
    }

    post {
        always {
            archiveArtifacts artifacts: 'target/*.jar',
                             allowEmptyArchive: true
        }
    }
}
```

## What This Pipeline Does

This pipeline:

- runs on a Jenkins agent with the label `linux-agent`
- starts automatically when GitHub sends a push event
- checks out code using the Git repo details configured in Jenkins job UI
- builds and tests the application using Maven
- publishes JUnit test reports in Jenkins
- builds a Docker image
- logs in to a private registry using Jenkins credentials
- pushes the Docker image
- archives the generated JAR file

## Stage Explanation

| Pipeline part | What it does |
| --- | --- |
| `agent { label 'linux-agent' }` | Runs the job on an agent that has the `linux-agent` label. |
| `githubPush()` | Starts the job when code is pushed to GitHub. |
| `checkout scm` | Checks out the same Git repo, branch, and credentials configured in the Jenkins job UI. |
| `sh 'mvn clean test package'` | Runs Maven to clean, test, and package the application. |
| `junit 'target/surefire-reports/*.xml'` | Reads Maven test XML files and shows test results in Jenkins. |
| `docker build` | Builds a Docker image using the Docker tool on the agent. |
| `withCredentials` | Safely injects registry username and password into the shell step. |
| `docker login` | Logs in to the private Docker registry. |
| `docker tag` | Creates the final registry image tag. |
| `docker push` | Pushes the image to the registry. |
| `archiveArtifacts` | Saves the generated JAR file in Jenkins build history. |

## What Is Required On The Agent

The agent must have the tools that actually run the commands:

- Git
- Java
- Maven
- Docker CLI
- access to a Docker engine

Even when Jenkins uses `sh`, the required tool must be installed on the agent.

## Jenkins UI Job Configuration

In a real Pipeline job, these details are usually given in Jenkins UI:

| Jenkins UI field | Example value |
| --- | --- |
| Job type | Pipeline |
| Definition | Pipeline script from SCM |
| SCM | Git |
| Repository URL | `https://github.com/company/payment-service.git` |
| Credentials | `github-credentials` |
| Branch | `*/main` |
| Script Path | `Jenkinsfile` |

Because these values are already configured in Jenkins UI, the Jenkinsfile uses:

```groovy
checkout scm
```

Do not repeat repo URL, branch, and credentials again inside the Jenkinsfile unless you need a custom checkout or a second repository.

## Production Real World Example

Example: payment service deployment pipeline.

```text
Developer pushes code to main
        ↓
GitHub webhook triggers Jenkins job
        ↓
Jenkins uses checkout scm
        ↓
Maven runs unit tests and creates JAR
        ↓
JUnit plugin publishes test report
        ↓
Docker builds image with BUILD_NUMBER tag
        ↓
Jenkins credentials provide registry login
        ↓
Docker pushes image to ECR/private registry
        ↓
Deployment stage can update Kubernetes using Helm or kubectl
        ↓
Jenkins archives JAR/test result evidence
```

In production, Jenkinsfile keeps the build logic, but Jenkins UI/job configuration stores the SCM source details.

## What Plugins Provide

| Plugin | What Jenkins gets from it |
| --- | --- |
| Git plugin | Git checkout step, branch selection, repository configuration, credentials support. |
| Credentials Binding plugin | Securely supplies username, password, tokens, or secrets to the build. |
| JUnit plugin | Converts test XML files into Jenkins test reports. |
| GitHub integration plugin | Starts the job when GitHub sends a webhook. |
| Pipeline plugins | Provide pipeline syntax such as `pipeline`, `stage`, `steps`, and `sh`. |

## Plugin Versus Tool In This Example

| Operation | Plugin responsibility | Tool responsibility |
| --- | --- | --- |
| Checkout code | Uses SCM details from Jenkins job UI | Git CLI downloads code |
| Maven build | May configure or select Maven | Maven compiles and packages code |
| Run tests | Jenkins starts the command | Maven executes tests |
| Show test report | JUnit plugin displays results | Maven generates XML result files |
| Docker login | Credentials plugin securely supplies secrets | Docker CLI performs login |
| Docker build | Jenkins runs the shell step | Docker engine builds the image |
| Docker push | Jenkins runs the shell step | Docker CLI pushes the image |
| GitHub push | Plugin/webhook starts the job | Build tools run after the job starts |

## Easy Sentence To Remember

A tool does the work.

A plugin helps Jenkins control, automate, secure, trigger, configure, or display that work.
