# Jenkins Tools UI

## What Is Tools UI?

`Manage Jenkins -> Tools` is where we configure command-line tools Jenkins jobs can use.

Examples:

- JDK
- Git
- Maven
- Gradle
- NodeJS
- Ant

The tool is the real executable installed on the Jenkins controller or agent.

Examples:

- `git`
- `java`
- `mvn`
- `gradle`
- `node`
- `npm`

## Plugin UI vs Tools UI

Plugin UI is used to install extra Jenkins features.

Tools UI is used to configure tool names, versions, and executable paths.

Example:

```text
Install NodeJS plugin
        |
        v
NodeJS section appears in Manage Jenkins -> Tools
        |
        v
Configure NodeJS name/version/path
        |
        v
Use NodeJS in Jenkins job or Jenkinsfile
```

## Why Tools UI Is Used

Jenkins jobs run commands on the controller or agent machine.

If Jenkins knows the tool location, it can use the configured tool.

If Jenkins does not know the tool location, it tries to find the command from the system `PATH`.

## What If Executable Location Is Not Added?

If we do not add the executable location in Tools UI, Jenkins depends on the system `PATH`.

Example:

```text
Manage Jenkins -> Tools -> Git installations
```

If no Git executable path is configured, Jenkins tries to run:

```bash
git
```

from the agent machine's `PATH`.

## Three Possible Cases

### 1. Tool Is Installed And Available In PATH

The Jenkins job works.

Example:

```bash
git --version
```

If this works on the Jenkins agent, Jenkins can also use Git.

### 2. Tool Is Installed But Not Available In PATH

The Jenkins job fails.

Example errors:

```text
git: command not found
```

```text
Cannot run program "git"
```

### 3. Tool Is Configured In Tools UI

Jenkins uses the configured tool path or version instead of guessing from `PATH`.

Example:

```text
Name: Git
Path to Git executable: /usr/bin/git
```

## Git Tool Example

Tools UI configuration:

```text
Manage Jenkins -> Tools -> Git installations

Name: Git
Path to Git executable: /usr/bin/git
```

Pipeline example:

```groovy
pipeline {
    agent any

    stages {
        stage('Check Git') {
            steps {
                sh 'git --version'
            }
        }
    }
}
```

## Maven Tool Example

Tools UI configuration:

```text
Manage Jenkins -> Tools -> Maven installations

Name: Maven-3.9
MAVEN_HOME: /opt/maven
```

Pipeline example:

```groovy
pipeline {
    agent any

    tools {
        maven 'Maven-3.9'
    }

    stages {
        stage('Build') {
            steps {
                sh 'mvn -version'
                sh 'mvn clean package'
            }
        }
    }
}
```

## Important Point For Agents

The tool must be available on the machine where the job runs.

If the job runs on an agent, the tool must exist on that agent.

A tool path that exists only on the Jenkins controller will not help an agent job.

Example:

```text
Controller has Maven: /opt/maven
Agent does not have Maven: /opt/maven
```

If the build runs on the agent, Maven will fail unless the agent also has Maven or Jenkins installs it there.

## Simple Flow

```text
Install plugin if required
        |
        v
Tool section appears in Manage Jenkins -> Tools
        |
        v
Configure tool name and path/version
        |
        v
Use that tool in freestyle job or Jenkinsfile
```

## Short Summary

Tools UI means Jenkins tool path and version configuration area.

If the executable location is not configured:

- Jenkins checks system `PATH`.
- The job works if the tool is already available in `PATH`.
- The job fails if the tool is not available in `PATH`.

