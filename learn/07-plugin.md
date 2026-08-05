# Jenkins Plugins and Tools

## Plugin vs Tool

A plugin teaches Jenkins how to perform or integrate a task.---> on docker controller

A tool is the actual software that performs the task. ----> on agents

A Jenkins plugin extends Jenkins and provides integration, Pipeline steps, UI options, credential handling, triggers, or reporting. A tool is the actual executable installed on the agent, such as Maven, Docker, Git, Terraform, or kubectl. The plugin tells Jenkins how to coordinate the operation, while the tool performs the real work. A dedicated plugin is not always required because Jenkins can run tools directly through shell commands.

### Maven Example

- Maven-related Jenkins plugin: Gives Jenkins Maven configuration, Pipeline integration, test-report support, and option
- mvn tool: The actual Maven executable, such as /opt/maven/bin/mvn, which compiles the application.

## Plugin and Tool Comparison

| Plugin                                                                              | Tool                                                                                   |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Extends Jenkins functionality                                                       | Performs the actual technical operation                                                |
| Usually installed on the Jenkins controller                                         | Usually installed on the agent                                                         |
| Adds Pipeline steps, integrations, UI, credentials support, reports, triggers, etc. | Provides executable commands such as `git`, `mvn`, `docker`, `terraform`, or `kubectl` |
| Examples: Git plugin, Docker Pipeline plugin, Kubernetes plugin                     | Examples: Git CLI, Docker CLI, Maven, Terraform, kubectl                               |
| Jenkins-specific software                                                           | General external software                                                              |

## Why Jenkins Needs Plugins

jenkins need plugins for:

- provide special Pipeline steps;
- manage credentials safely;
- connect Jenkins to external systems;
- create agents dynamically;
- publish reports;
- display results in the Jenkins UI;
- trigger jobs from GitHub or other platforms.

## Git Example

### Agent

1. install git
2. git clone https://github.com/company/app.git

The Git CLI performs the clone.

### Controller

The Git plugin allows Jenkins to:

- configure a Git repository in the job;
- use Jenkins credentials;
- poll the repository;
- perform checkout using checkout scm;
- record commit information;
- integrate with Pipeline jobs.

```text
Git
Git plugin on controller
        ↓
Git CLI on agent
        ↓
Repository checkout
```

## Maven Example Flow

```text
Maven
Pipeline/job configuration
        ↓
Maven installed on agent
        ↓
mvn clean package
```

The Maven tool actually builds the application.

## Docker Example Flow

```text
Docker
Docker Pipeline plugin
        ↓
Docker CLI/engine on agent
        ↓
Image build and push
```

## Kubernetes Example Flow

```text
Kubernetes
Kubernetes plugin
        ↓
Creates dynamic Jenkins agent Pods
        ↓
Containers inside Pods contain Maven, Docker, kubectl, etc.
```

The Kubernetes plugin communicates with Kubernetes and creates agents. It does not automatically replace every tool needed inside those agents.

## SonarQube Example Flow

```text
SonarQube
SonarQube Jenkins plugin
        ↓
SonarScanner installed on agent
        ↓
Analysis sent to SonarQube server
```

- Plugin: integrates Jenkins with the SonarQube server and quality gate.
- SonarScanner: scans the source code.
- SonarQube server: processes and displays the results.

## Tools

tool configuration is stored on the Jenkins controller, but the actual tool is installed or used on the machine where the build runs—usually the agent.

```text
Jenkins Controller
Manage Jenkins → Tools
        │
        │ Stores tool name, version and installer
        ▼
Jenkins Agent
Maven / JDK / Gradle / NodeJS runs here
        │
        ▼
Build executes
```

In Manage Jenkins → Tools, you configure:

- Name: Maven-3.9
- Version: Maven 3.9.x
- Install automatically: Enabled

### Pipeline

```groovy
pipeline {
    agent {
        label 'AGENT-1'
    }

    tools {
        maven 'Maven-3.9'
    }

    stages {
        stage('Build') {
            steps {
                sh 'mvn clean package'
            }
        }
    }
}
```

Because the job runs on AGENT-1, Jenkins makes Maven available on AGENT-1, not just on the controller. Tools used in a Pipeline must first be defined under Manage Jenkins → Tools.

## Two Possible Configurations

### 1. Install automatically enabled

```text
Controller stores configuration
        ↓
Job starts on Agent-1
        ↓
Jenkins downloads Maven/JDK/Gradle on Agent-1
        ↓
Tool runs on Agent-1
```

The first build may download the tool. Later builds reuse the installed copy.

### 2. Install automatically disabled

You provide a path:

```text
MAVEN_HOME = /opt/maven
```

Then Maven must already exist on the machine where the job runs:

```text
/opt/maven/bin/mvn
```

For an agent build, that path must exist on the agent. A path existing only on the controller will not help the agent.

## Real Company Example

Suppose a Jenkins agent must:

- clone code;
- run Maven;
- build a Docker image;
- push it to ECR;
- deploy it to EKS.

The agent may need:

- Git
- Java
- Maven
- Docker
- AWS CLI
- kubectl
- Helm

Jenkins may use plugins such as:

- Git plugin
- Pipeline plugin
- Credentials Binding plugin
- Docker Pipeline plugin
- Kubernetes plugin
- AWS-related integration plugin

Flow:

```text
Developer pushes code
        ↓
GitHub webhook/plugin triggers Jenkins
        ↓
Git plugin checks out code using Git CLI
        ↓
Maven tool builds the application
        ↓
Docker tool builds the image
        ↓
AWS CLI pushes image to ECR
        ↓
Helm/kubectl deploys to EKS
```

## Do Not Install Unnecessary Plugins

A good Jenkins practice is:

- Use a plugin when it provides useful Jenkins integration.
- Use shell commands when a normal CLI is sufficient.

Too many plugins can cause:

- security vulnerabilities;
- dependency conflicts;
- Jenkins upgrade problems;
- controller performance issues;
- additional maintenance work.

A Jenkins plugin extends Jenkins and provides integration, Pipeline steps, UI options, credential handling, triggers, or reporting. A tool is the actual executable installed on the agent, such as Maven, Docker, Git, Terraform, or kubectl. The plugin tells Jenkins how to coordinate the operation, while the tool performs the real work. A dedicated plugin is not always required because Jenkins can run tools directly through shell commands.



sh 'terraform plan'
Jenkins is only asking the agent’s operating system to execute the command.

The Jenkins agent must have Terraform installed:  terraform --version

**Pipeline plugin provides the sh step**, but the external tool performs the operation.