# Jenkins Setup README

This README is for setting up a Jenkins controller and agent on AWS EC2, then preparing Jenkins UI for pipeline work and SonarQube integration.

## Goal

By the end, you will have:

- Jenkins controller installed and reachable on port `8080`
- Jenkins agent prepared with Java
- Jenkins UI configured with plugins, credentials, tools, system settings, and nodes
- Jenkins ready to run a pipeline with SonarQube analysis

## Important Names

Use these exact names where mentioned. Jenkinsfile values must match Jenkins UI values.

| Item | Exact name |
| --- | --- |
| SonarQube server in Jenkins System | `SonarQube` |
| SonarScanner tool in Jenkins Tools | `SonarScanner` |
| SonarQube token credential ID | `sonarqube-token` |
| Agent SSH credential ID | `jenkins-agent-ssh` |

## Jenkins UI Map

Most Jenkins configuration happens under `Manage Jenkins`.

| Jenkins UI area | What we do there |
| --- | --- |
| `Plugins` | Install Jenkins features such as Pipeline, Git, SSH agent, and SonarQube Scanner |
| `Credentials` | Store SSH keys, Git tokens, and SonarQube token securely |
| `System` | Configure Jenkins URL and SonarQube server URL |
| `Tools` | Configure Java, Git, Maven, and SonarScanner tools |
| `Nodes` | Add Jenkins agent server |
| `Pipeline job` | Connect Git repository and run Jenkinsfile |

## 1. Launch Jenkins Controller EC2

What we are doing:

Creating the main Jenkins server. This server hosts the Jenkins UI and controls pipeline execution.

Recommended EC2 values:

| Setting | Value |
| --- | --- |
| Name | `jenkins-controller` |
| AMI | RHEL 9 or Amazon Linux 2023 |
| Instance type | `t3.medium` or larger |
| Storage | `30 GB gp3` or larger |
| VPC | Same VPC as agents and SonarQube |
| Public IP | Enable |

Security group inbound rules:

| Type | Port | Source | Why |
| --- | --- | --- | --- |
| SSH | `22` | My IP | SSH login |
| Custom TCP | `8080` | My IP | Open Jenkins UI from browser |
| Custom TCP | `8080` | SonarQube security group | Required later for SonarQube webhook |

## 2. Connect to Jenkins Controller

From your local machine:

```bash
chmod 400 your-key.pem
ssh -i your-key.pem ec2-user@JENKINS_PUBLIC_IP
```

Example:

```bash
ssh -i jansi.pem ec2-user@54.123.45.67
```

## 3. Partition the Disk

What we are doing:

Expanding disk space for Jenkins logs, jobs, plugins, workspaces, and home directory.

Run only if your EC2 disk layout uses these logical volumes:

```bash
sudo growpart /dev/nvme0n1 4

sudo lvextend -L +10G /dev/mapper/RootVG-varVol
sudo lvextend -L +10G /dev/mapper/RootVG-rootVol
sudo lvextend -l +100%FREE /dev/mapper/RootVG-homeVol

sudo xfs_growfs /
sudo xfs_growfs /var
sudo xfs_growfs /home
```

Verify disk:

```bash
df -h
```

## 4. Install Jenkins on Controller

What we are doing:

Installing Java 21, adding the Jenkins repository, installing Jenkins, and starting the Jenkins service.

Run on Jenkins controller:

```bash
sudo rm -f /etc/yum.repos.d/jenkins.repo

sudo curl -fsSL \
  https://pkg.jenkins.io/rpm-stable/jenkins.repo \
  -o /etc/yum.repos.d/jenkins.repo

cat /etc/yum.repos.d/jenkins.repo

sudo rpm --import \
  https://pkg.jenkins.io/rpm-stable/jenkins.io-2026.key

sudo dnf clean all
sudo dnf makecache --refresh
sudo dnf repolist | grep -i jenkins

sudo dnf install -y fontconfig java-21-openjdk
java --version

sudo dnf install -y jenkins

sudo systemctl daemon-reload
sudo systemctl enable --now jenkins
sudo systemctl status jenkins --no-pager
```

## 5. Open Jenkins UI

Open from your browser:

```text
http://JENKINS_PUBLIC_IP:8080
```

If the browser does not open:

```bash
sudo systemctl status jenkins --no-pager
sudo ss -lntp | grep 8080
```

Also confirm the EC2 security group allows port `8080` from your IP.

## 6. Unlock Jenkins

What we are doing:

Getting the first admin password created by Jenkins during installation.

Run on Jenkins controller:

```bash
sudo cat /var/lib/jenkins/secrets/initialAdminPassword
```

Paste the password in Jenkins UI.

Then:

```text
Install suggested plugins
Create first admin user
Save and continue
Start using Jenkins
```

## 7. Jenkins UI: Plugins

Path:

```text
Manage Jenkins
Plugins
Available plugins
```

What we are doing:

Installing the Jenkins features needed for Git checkout, pipeline execution, SSH agents, credentials, and SonarQube.

Install or verify these plugins:

| Plugin | Why it is needed |
| --- | --- |
| `Git` | Checkout source code from Git repositories |
| `Pipeline` | Run Jenkinsfile pipelines |
| `Credentials` | Store secrets safely in Jenkins |
| `Credentials Binding` | Inject credentials into pipelines |
| `Plain Credentials` | Provides `Secret text` credential type |
| `SSH Build Agents` | Connect Jenkins controller to agent using SSH |
| `SonarQube Scanner for Jenkins` | Run SonarQube analysis from Jenkins |
| `Maven Integration` | Needed only if your project uses Maven jobs |

After installing plugins:

```text
Restart Jenkins if Jenkins asks for restart.
```

Server restart command:

```bash
sudo systemctl restart jenkins
```

## 8. Jenkins UI: Credentials

Path:

```text
Manage Jenkins
Credentials
System
Global credentials (unrestricted)
Add Credentials
```

What we are doing:

Saving secrets in Jenkins so jobs and nodes can use them without hardcoding passwords or tokens.

### 8.1 Agent SSH Credential

Use this when Jenkins controller connects to an EC2 agent through SSH.

Credential values:

| Field | Value |
| --- | --- |
| Kind | `SSH Username with private key` |
| Scope | `Global` |
| ID | `jenkins-agent-ssh` |
| Description | `SSH key for Jenkins agent` |
| Username | `ec2-user` |
| Private Key | Paste private key or use key file method |

### 8.2 Git Credential

Use this if Jenkins must pull from a private Git repository.

Common option:

| Field | Value |
| --- | --- |
| Kind | `Username with password` |
| Scope | `Global` |
| Username | Git username |
| Password | Git token |
| ID | `git-token` |
| Description | `Git repository token` |

### 8.3 SonarQube Token Credential

Use this after generating a token from SonarQube.

Credential values:

| Field | Value |
| --- | --- |
| Kind | `Secret text` |
| Scope | `Global` |
| Secret | Paste SonarQube token |
| ID | `sonarqube-token` |
| Description | `SonarQube authentication token` |

Important:

The SonarQube server token dropdown accepts `Secret text`. It will not show SSH keys, username/password credentials, secret files, or certificates.

## 9. Launch Jenkins Agent EC2

What we are doing:

Creating a separate build server. Jenkins controller will send jobs to this agent.

Recommended EC2 values:

| Setting | Value |
| --- | --- |
| Name | `jenkins-agent` |
| AMI | Same OS family as controller |
| Instance type | `t3.medium` or larger |
| Storage | `20 GB gp3` or larger |
| VPC | Same VPC as Jenkins controller |
| Public IP | Optional |

Agent security group inbound rule:

| Type | Port | Source |
| --- | --- | --- |
| SSH | `22` | Jenkins controller security group |

## 10. Install Java on Jenkins Agent

Run on the agent server:

```bash
sudo dnf install -y fontconfig java-21-openjdk
java --version
mkdir -p /home/ec2-user/jenkins-agent
```

Why:

Jenkins remoting requires Java on the agent.

## 11. Jenkins UI: Add Agent Node

Path:

```text
Manage Jenkins
Nodes
New Node
```

What we are doing:

Registering the EC2 agent server inside Jenkins so pipelines can run on it.

Create node:

| Field | Value |
| --- | --- |
| Node name | `agent-1` |
| Type | `Permanent Agent` |

Configure node:

| Field | Value |
| --- | --- |
| Number of executors | `1` |
| Remote root directory | `/home/ec2-user/jenkins-agent` |
| Labels | `linux` |
| Usage | `Use this node as much as possible` |
| Launch method | `Launch agents via SSH` |
| Host | Agent private IP |
| Credentials | `jenkins-agent-ssh` |
| Host Key Verification Strategy | Use known hosts for real setup, non-verifying only for practice |

Click:

```text
Save
Launch agent
```

Verify agent:

```text
Manage Jenkins
Nodes
agent-1
Status should be connected
```

## 12. Jenkins UI: Tools

Path:

```text
Manage Jenkins
Tools
```

What we are doing:

Defining tool names Jenkins pipelines can call.

### 12.1 Git

Usually Jenkins auto-detects Git. If needed, configure:

| Field | Value |
| --- | --- |
| Name | `Default` |
| Path to Git executable | `git` |

### 12.2 Java

If Java is already installed by OS package, you can use system Java.

Verify from controller and agent:

```bash
java --version
```

### 12.3 SonarScanner

Path:

```text
Manage Jenkins
Tools
SonarQube Scanner installations
Add SonarQube Scanner
```

Configure:

| Field | Value |
| --- | --- |
| Name | `SonarScanner` |
| Install automatically | Checked |

Important:

This exact name must match the Jenkinsfile:

```groovy
def scannerHome = tool 'SonarScanner'
```

Click:

```text
Save
```

## 13. Jenkins UI: System

Path:

```text
Manage Jenkins
System
```

What we are doing:

Configuring global Jenkins settings used by jobs and integrations.

### 13.1 Jenkins Location

Set:

| Field | Value |
| --- | --- |
| Jenkins URL | `http://JENKINS_PUBLIC_IP:8080/` |

### 13.2 SonarQube Servers

Use this after the SonarQube server is running.

Find SonarQube private IP in AWS:

```text
AWS Console
EC2
sonarqube-server
Private IPv4 address
```

In Jenkins:

```text
Manage Jenkins
System
SonarQube installations
Add SonarQube
```

Configure:

| Field | Value |
| --- | --- |
| Name | `SonarQube` |
| Server URL | `http://SONARQUBE_PRIVATE_IP:9000` |
| Server authentication token | `sonarqube-token` |

Important:

This exact name must match the Jenkinsfile:

```groovy
withSonarQubeEnv('SonarQube')
```

Click:

```text
Save
```

## 14. SonarQube Webhook for Jenkins

This step is created inside SonarQube UI, but Jenkins must allow traffic first.

What we are doing:

Allowing SonarQube to notify Jenkins after analysis finishes, so Jenkins can run `waitForQualityGate()`.

Jenkins security group inbound rule:

| Type | Port | Source |
| --- | --- | --- |
| Custom TCP | `8080` | SonarQube security group |

SonarQube UI path:

```text
Administration
Configuration
Webhooks
Create
```

Webhook values:

| Field | Value |
| --- | --- |
| Name | `Jenkins` |
| URL | `http://JENKINS_PRIVATE_IP:8080/sonarqube-webhook/` |

Important:

Keep the final `/` in the webhook URL.

## 15. Create Jenkins Pipeline Job

Path:

```text
Jenkins Dashboard
New Item
Pipeline
```

What we are doing:

Creating a job that reads the Jenkinsfile from your Git repository.

Recommended job settings:

| Area | Value |
| --- | --- |
| Definition | `Pipeline script from SCM` |
| SCM | `Git` |
| Repository URL | Your Git repository URL |
| Credentials | Git credential, if private repo |
| Branch | `*/main` or your branch |
| Script Path | `Jenkinsfile` |

Click:

```text
Save
Build Now
```

## 16. Jenkinsfile Example with SonarQube

Use this only after SonarQube and SonarScanner are configured.

```groovy
pipeline {
    agent any

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('SonarQube Analysis') {
            steps {
                script {
                    def scannerHome = tool 'SonarScanner'

                    withSonarQubeEnv('SonarQube') {
                        sh """
                            ${scannerHome}/bin/sonar-scanner
                        """
                    }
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
    }
}
```

## 17. Verify Jenkins Setup

Controller service:

```bash
sudo systemctl status jenkins --no-pager
```

Jenkins UI:

```text
http://JENKINS_PUBLIC_IP:8080
```

Agent:

```text
Manage Jenkins
Nodes
agent-1 should be connected
```

SonarQube from Jenkins server:

```bash
curl http://SONARQUBE_PRIVATE_IP:9000/api/system/status
```

Expected:

```json
{"status":"UP"}
```

## 18. Troubleshooting

### Jenkins UI Not Opening

Check service:

```bash
sudo systemctl status jenkins --no-pager
```

Check port:

```bash
sudo ss -lntp | grep 8080
```

Check security group:

```text
Port 8080 must allow your IP.
```

### Agent Not Connecting

Check:

```text
1. Agent EC2 is running.
2. Agent security group allows SSH from Jenkins controller security group.
3. Java is installed on agent.
4. Jenkins credential ID is jenkins-agent-ssh.
5. Remote root directory exists.
```

### SonarQube Token Dropdown Shows Only None

Correct path:

```text
Manage Jenkins
Credentials
System
Global credentials (unrestricted)
Add Credentials
```

Credential must be:

| Field | Value |
| --- | --- |
| Kind | `Secret text` |
| Scope | `Global` |
| ID | `sonarqube-token` |

These credential types will not appear in the SonarQube token dropdown:

```text
Username with password
SSH Username with private key
Secret file
Certificate
```

If plugins were recently installed:

```bash
sudo systemctl restart jenkins
```

Then reload:

```text
Manage Jenkins
System
Ctrl + Shift + R
Open the token dropdown again
```

## 19. Final Checklist

Before running a real pipeline:

```text
[ ] Jenkins controller EC2 is running
[ ] Jenkins UI opens on port 8080
[ ] Java 21 is installed
[ ] Jenkins service is running
[ ] Required plugins are installed
[ ] Agent credential exists as jenkins-agent-ssh
[ ] Agent node is connected
[ ] SonarQube token exists as sonarqube-token
[ ] SonarQube server name in System is SonarQube
[ ] SonarScanner tool name in Tools is SonarScanner
[ ] Jenkins security group allows webhook traffic from SonarQube
[ ] Pipeline job can checkout code
```
