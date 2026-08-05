# Jenkins Environment Variables

Environment variables are named values available inside a Jenkins Pipeline.

Jenkins provides some default variables automatically, and we can also create custom variables using the `environment` block.

## Default Jenkins Environment Variables

Common variables Jenkins provides automatically:

| Variable | Meaning |
| --- | --- |
| `BUILD_NUMBER` | Current build number |
| `BUILD_ID` | Current build ID |
| `BUILD_URL` | URL of the current build |
| `JOB_NAME` | Name of the Jenkins job |
| `WORKSPACE` | Workspace directory used by the build |
| `JENKINS_URL` | Jenkins server URL |
| `NODE_NAME` | Node or agent name where the build is running |
| `EXECUTOR_NUMBER` | Executor slot used by the build |

Example:

```groovy
pipeline {
    agent {
        label 'AGENT-1'
    }

    stages {
        stage('Information') {
            steps {
                echo "Job: ${env.JOB_NAME}"
                echo "Build: ${env.BUILD_NUMBER}"
                echo "Workspace: ${env.WORKSPACE}"
            }
        }
    }
}
```

Jenkins exposes Pipeline environment variables using the global `env` object.

## Custom Environment Variables

Custom variables are defined inside the `environment` block.

Correct example:

```groovy
pipeline {
    agent {
        label "AGENT-1"
    }

    environment {
        PROJECT = 'roboshop'
        ENVIRONMENT = 'dev'
        COMPONENT = 'env'
    }

    stages {
        stage('stage-env') {
            steps {
                echo "project name is ${PROJECT}"
                echo "project deployed in ${ENVIRONMENT}"
                echo "component ${COMPONENT} deployed in ${ENVIRONMENT}"
            }
        }
    }
}
```

## Important Correction

This is wrong:

```groovy
echo "component ${COMPONENT} deployed in ${ENVIRONMNET}"
```

This is correct:

```groovy
echo "component ${COMPONENT} deployed in ${ENVIRONMENT}"
```

Variable names must match exactly.

`ENVIRONMNET` is not the same as `ENVIRONMENT`.

## Avoid Extra Spaces In Values

This stores spaces inside the value:

```groovy
PROJECT = ' roboshop '
```

Better:

```groovy
PROJECT = 'roboshop'
```

## Environment Variable Scope

Environment variables can be defined globally for the complete pipeline or inside an individual stage.

### Pipeline-Level Variable

```groovy
pipeline {
    agent any

    environment {
        APP_NAME = 'frontend'
    }

    stages {
        stage('Build') {
            steps {
                echo "Application: ${APP_NAME}"
            }
        }
    }
}
```

Available to all stages.

### Stage-Level Variable

```groovy
pipeline {
    agent any

    stages {
        stage('Deploy') {
            environment {
                ENVIRONMENT = 'production'
            }

            steps {
                echo "Deploying to ${ENVIRONMENT}"
            }
        }
    }
}
```

Available only inside that stage.

## Easy Sentence To Remember

Use Jenkins default variables for build information.

Use custom environment variables for values your pipeline needs, such as project name, environment name, region, or component.
