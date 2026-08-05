# Jenkins withCredentials

## What Is withCredentials?

`withCredentials` is a Jenkins Pipeline step used to temporarily read credentials stored in Jenkins and expose them as environment variables.

We use it so secrets are not hard-coded directly inside the `Jenkinsfile`.

Examples of secrets:

- Docker Hub username and password
- GitHub token
- AWS access key and secret key
- SonarQube token
- SSH private key

## Where Credentials Are Stored

Credentials are first stored in Jenkins:

```text
Manage Jenkins
        |
        v
Credentials
        |
        v
Add Credentials
        |
        v
Each credential receives an ID
```

Jenkins stores credentials encrypted on the controller.

The `Jenkinsfile` uses only the credential ID, not the real secret value.

## Docker Login Example

In Jenkins Credentials, assume we created this credential:

```text
Credential ID: dockerhub-creds
Type: Username with password
```

Pipeline example:

```groovy
stage('Docker Login') {
    steps {
        withCredentials([
            usernamePassword(
                credentialsId: 'dockerhub-creds',
                usernameVariable: 'DOCKER_USER',
                passwordVariable: 'DOCKER_PASSWORD'
            )
        ]) {
            sh '''
                echo "$DOCKER_PASSWORD" |
                docker login -u "$DOCKER_USER" --password-stdin
            '''
        }
    }
}
```

## How It Works

Inside the `withCredentials` block:

- `DOCKER_USER` contains the Docker Hub username.
- `DOCKER_PASSWORD` contains the Docker Hub password.
- Jenkins makes these variables available only inside the block.

After the block finishes, those variables should not be used.

## Why This Is Better

Bad practice:

```groovy
sh 'docker login -u myuser -p mypassword'
```

Good practice:

```groovy
withCredentials([
    usernamePassword(
        credentialsId: 'dockerhub-creds',
        usernameVariable: 'DOCKER_USER',
        passwordVariable: 'DOCKER_PASSWORD'
    )
]) {
    sh 'echo "$DOCKER_PASSWORD" | docker login -u "$DOCKER_USER" --password-stdin'
}
```

## Stage Failure Behavior

If a shell command inside a Jenkins stage fails with a non-zero exit code, Jenkins marks the stage as failed.

Example:

```groovy
stage('Build') {
    steps {
        sh 'mvn clean package'
    }
}
```

If `mvn clean package` fails, the `Build` stage fails.

## Short Summary

- Store secrets in Jenkins Credentials.
- Use the credential ID in the `Jenkinsfile`.
- Use `withCredentials` to bind secrets temporarily to environment variables.
- Use the variables only inside the `withCredentials` block.
- Do not hard-code passwords, tokens, or keys in the pipeline.
