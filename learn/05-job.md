# Job

job as a user-configured description of the work Jenkins should perform

a job defines:

- TRIGGER: when the pipeline should run (POLL SCM PERIODICALLY,GITHUB WEBHOOK TRIGGER JENKINS)
- PIPELINE: where the source code is located (Define Pipeline AN STORE IT IN JENKINS MASTER or pull it from source control GIT.)
- which agent should run it (IN JenkinsFile describe the lable of the agent)
- what build commands should run ( (IN JenkinsFile describe BUILD STAGES )
- what tests to run (IN JenkinsFile describe TEST STAGE)
- Where the application should be deployed (IN JenkinsFile describe ECR,kubectl,helm)

## Build

one execution of job

```text
Job: frontend-pipeline

Build #1 → Failed
Build #2 → Success
Build #3 → Success
Build #4 → Unstable
```

The job is the permanent definition. Each time Jenkins executes that job, it creates a new build.

## Stage

A stage is a logical section of a pipeline.
Stages help users understand where the pipeline is currently running or where it failed.

Common stages:

- Checkout
- Build
- Unit Test
- Sonar Scan
- Security Scan
- Docker Build
- Deploy

Example:

```groovy
stages{
    stage('Build') {
        steps {
            sh 'mvn clean package'
        }
    }
}
```

## Steps

indiviadual action executed inside stage

```groovy
stages {
    stage('build') {
        steps {
            sh ' mvn clean package'
            echo ' build completed'
        }
    }
}
```
