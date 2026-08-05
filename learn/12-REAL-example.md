# Real Jenkins Pipeline Flow

This example shows what happens in a real Jenkins pipeline when a developer pushes code to GitHub.

Example application:

```text
Repository: https://github.com/company/roboshop-frontend.git
Branch: main
Jenkins job: roboshop-frontend
Agent label: AGENT-1
Build number: #56
```

## Jenkins Job Configuration

In Jenkins UI, configure the job like this:

| Jenkins UI field | Example value |
| --- | --- |
| Job type | Pipeline |
| Definition | Pipeline script from SCM |
| SCM | Git |
| Repository URL | `https://github.com/company/roboshop-frontend.git` |
| Branch | `*/main` |
| Trigger | GitHub hook trigger |
| Agent label in Jenkinsfile | `AGENT-1` |

In GitHub app repo, configure webhook:

```text
Repository Settings → Webhooks
Payload URL: https://<jenkins-ip>/github-webhook/
```

## End-To-End Flow

```text
Developer pushes code to GitHub
        ↓
GitHub webhook sends request to Jenkins controller
        ↓
Jenkins controller identifies the matching job
        ↓
Jenkins creates Build #56
        ↓
Build enters the queue
        ↓
Jenkins finds an online agent with label AGENT-1
        ↓
Jenkins allocates a free executor
        ↓
Jenkins creates or reuses the workspace on the agent
        ↓
Source code is checked out into the workspace
        ↓
Pipeline stages run
        ↓
Results are recorded in build history
        ↓
Executor becomes free for the next build
```

## Step-By-Step Explanation

### 1. Developer Pushes Code

The developer pushes code to the application repository:

```bash
git push origin main
```

### 2. GitHub Sends Webhook

GitHub sends an HTTP request to Jenkins:

```text
POST https://jenkins.example.com/github-webhook/
```

The webhook tells Jenkins:

```text
Repository changed
Branch: main
Commit: abc123
Author: Jansi
```

### 3. Jenkins Identifies The Job

The Jenkins controller checks jobs configured with the GitHub webhook trigger.

It compares the webhook repository and branch with the Jenkins job SCM configuration.

```text
Webhook repository: company/roboshop-frontend
                    ↓ matches
Jenkins job repository: company/roboshop-frontend
```

Jenkins identifies the matching job:

```text
roboshop-frontend
```

### 4. Jenkins Creates A Build

Jenkins creates a new build execution:

```text
roboshop-frontend #56
```

The job is the permanent configuration.

The build is one execution of that job.

### 5. Build Enters The Queue

The build waits until Jenkins finds a suitable agent and executor.

```text
Queue item:
Job: roboshop-frontend
Build: #56
Required label: AGENT-1
```

### 6. Jenkins Finds Eligible Agents

Jenkins evaluates connected nodes:

- Does the label match the required agent label?
- Is the matching agent online?
- Is the node accepting tasks?
- Is an executor available?
- Are scheduling restrictions satisfied?

### 7. Jenkins Allocates An Executor

If an agent has a free executor, Jenkins assigns the build to it.

Example:

```text
AGENT-1 / Executor 1
```

### 8. Jenkins Creates Or Reuses Workspace

Jenkins prepares a workspace on the selected agent.

Example:

```text
/home/ec2-user/jenkins/workspace/roboshop-frontend
```

The `agent` directive causes Jenkins to queue the work, allocate an executor, and allocate a workspace.

### 9. Code Is Checked Out

For a Pipeline job configured from Jenkins UI, the Jenkinsfile normally uses:

```groovy
checkout scm
```

The actual Git operation runs on the agent:

```bash
git clone https://github.com/company/roboshop-frontend.git
git checkout abc123
```

### 10. Pipeline Stages Run

Example stages:

```text
Checkout
Build
Test
Docker Build
Docker Push
Deploy
```

Example commands:

```bash
npm install
npm test
docker build -t frontend:56 .
docker push <account>.dkr.ecr.us-east-1.amazonaws.com/frontend:56
```

### 11. Console Output Goes Back To Controller

Commands run on the agent, but logs are shown in Jenkins UI.

```text
Agent command output
        ↓
Jenkins Remoting
        ↓
Controller
        ↓
Console Output page
```

### 12. Results Are Recorded

The controller records build details:

```text
Build status: SUCCESS
Duration: 6 minutes
Build number: 56
Commit: abc123
Agent: AGENT-1
```

### 13. Executor Becomes Free

After the build finishes:

```text
AGENT-1 / Executor 1 = Idle
```

The next eligible queued task can use it.

## Controller Versus Agent

| Jenkins part | Responsibility |
| --- | --- |
| Controller | Receives webhook, identifies job, creates build, manages queue, records result |
| Agent | Checks out code, runs build/test/deploy commands, uses workspace |
| Executor | Runs one build at a time on the agent |
| Workspace | Directory where code and build files exist during execution |

## Easy Sentence To Remember

Controller decides what should run.

Agent executes the work.

Executor is the slot.

Workspace is the directory.
