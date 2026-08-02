# SonarQube Setup README

This README is for installing SonarQube Community Build on AWS EC2 and connecting it with Jenkins.

## Goal

By the end, you will have:

- SonarQube running on EC2 with Docker
- SonarQube reachable on port `9000`
- SonarQube token generated for Jenkins
- Jenkins configured through UI sections: Plugins, Credentials, System, Tools
- SonarQube webhook configured for Jenkins quality gate
- Git repository prepared with `sonar-project.properties`
- Jenkinsfile ready to run SonarQube analysis

## Architecture

```text
Developer laptop
  |
  | http://JENKINS_PUBLIC_IP:8080
  | http://SONARQUBE_PUBLIC_IP:9000
  |
AWS VPC
  |
  |-- Jenkins controller EC2
  |      Port 8080
  |
  |-- SonarQube EC2
         Port 9000
```

## Important Names

Use these names exactly. Jenkinsfile values must match Jenkins UI values.

| Item | Exact value |
| --- | --- |
| SonarQube container | `sonarqube` |
| Jenkins credential ID | `sonarqube-token` |
| Jenkins SonarQube server name | `SonarQube` |
| Jenkins SonarScanner tool name | `SonarScanner` |
| SonarQube webhook name | `Jenkins` |
| Project config file | `sonar-project.properties` |

## Setup Flow

| Part | Where | What we configure |
| --- | --- | --- |
| 1 | AWS EC2 | Launch SonarQube server |
| 2 | EC2 terminal | Install Docker and run SonarQube |
| 3 | SonarQube UI | Login and generate token |
| 4 | Jenkins UI: Plugins | Install SonarQube plugin |
| 5 | Jenkins UI: Credentials | Save SonarQube token |
| 6 | Jenkins UI: System | Add SonarQube server URL |
| 7 | Jenkins UI: Tools | Add SonarScanner |
| 8 | SonarQube UI: Webhooks | Create Jenkins webhook |
| 9 | Git repo | Add `sonar-project.properties` and Jenkinsfile |

## 1. Launch SonarQube EC2 Instance

What we are doing:

Creating a dedicated EC2 server for SonarQube.

Go to AWS:

```text
EC2
Instances
Launch instances
```

Use these values:

| Setting | Value |
| --- | --- |
| Name | `sonarqube-server` |
| AMI | Amazon Linux 2023 AMI |
| Architecture | 64-bit x86 |
| Instance type | `c7i-flex.large` |
| Storage | `30 GB gp3` |
| VPC | Same VPC as Jenkins |
| Public IP | Enable |

Why this size:

SonarQube needs at least 2 CPU cores, 4 GB RAM, and 30 GB disk for a small practice setup.

Important:

Use Amazon Linux 2023. Do not use RHEL 9 for this Docker setup. On RHEL 9, Docker commands can install `podman-docker`, and `docker.service` may not exist.

## 2. Configure SonarQube Security Group

What we are doing:

Allowing your laptop and Jenkins to reach SonarQube.

Initial inbound rules:

| Type | Port | Source | Why |
| --- | --- | --- | --- |
| SSH | `22` | My IP | Connect to EC2 |
| Custom TCP | `9000` | My IP | Open SonarQube UI |

Later, add Jenkins access:

| Type | Port | Source | Why |
| --- | --- | --- | --- |
| Custom TCP | `9000` | Jenkins security group | Jenkins analysis and API calls |

## 3. Connect to SonarQube EC2

From your local machine:

```bash
chmod 400 your-key.pem
ssh -i your-key.pem ec2-user@SONARQUBE_PUBLIC_IP
```

Example:

```bash
ssh -i jansi.pem ec2-user@54.123.45.67
```

## 4. Verify Operating System

What we are doing:

Confirming the instance is Amazon Linux 2023 before installing Docker.

Run:

```bash
cat /etc/os-release
```

Correct output must contain:

```text
NAME="Amazon Linux"
VERSION="2023"
ID="amzn"
```

Do not continue if it contains:

```text
Red Hat Enterprise Linux
ID="rhel"
```

If it is RHEL, terminate the instance and launch a new Amazon Linux 2023 instance.

## 5. Install Docker

What we are doing:

Installing Docker, starting the Docker service, and allowing `ec2-user` to run Docker commands.

Run on SonarQube EC2:

```bash
set -e

echo "===== Checking operating system ====="
source /etc/os-release

if [ "$ID" != "amzn" ]; then
  echo "ERROR: This is not Amazon Linux."
  echo "Launch a new EC2 instance using Amazon Linux 2023 AMI."
  exit 1
fi

echo "Operating system is correct: $PRETTY_NAME"

echo "===== Updating packages ====="
sudo dnf update -y

echo "===== Installing Docker ====="
sudo dnf install -y docker

echo "===== Starting Docker ====="
sudo systemctl enable --now docker

echo "===== Checking Docker service ====="
sudo systemctl status docker --no-pager

echo "===== Adding ec2-user to Docker group ====="
sudo usermod -aG docker ec2-user

echo "===== Installation completed ====="
echo "Now run: exit"
echo "Then reconnect to the EC2 instance."
```

## 6. Exit and Reconnect

What we are doing:

Reloading group permissions so `ec2-user` can run Docker without `sudo`.

Exit:

```bash
exit
```

Reconnect:

```bash
ssh -i your-key.pem ec2-user@SONARQUBE_PUBLIC_IP
```

## 7. Start SonarQube Container

What we are doing:

Creating required Linux settings, persistent Docker volumes, and the SonarQube container.

Run after reconnecting:

```bash
set -e

echo "===== Checking Docker ====="
docker --version
docker ps

echo "===== Testing Docker ====="
docker run --rm hello-world

echo "===== Configuring Linux for SonarQube ====="
sudo tee /etc/sysctl.d/99-sonarqube.conf > /dev/null <<'EOF'
vm.max_map_count=524288
fs.file-max=131072
EOF

sudo sysctl --system

echo "===== Verifying kernel settings ====="
sysctl vm.max_map_count
sysctl fs.file-max

echo "===== Creating persistent Docker volumes ====="
docker volume create sonarqube_data
docker volume create sonarqube_logs
docker volume create sonarqube_extensions
docker volume create sonarqube_temp

echo "===== Downloading SonarQube Community Build ====="
docker pull sonarqube:community

echo "===== Removing any previous SonarQube container ====="
docker rm -f sonarqube 2>/dev/null || true

echo "===== Starting SonarQube ====="
docker run -d \
  --name sonarqube \
  --restart unless-stopped \
  --stop-timeout 3600 \
  -p 9000:9000 \
  --ulimit nofile=131072:131072 \
  --ulimit nproc=8192:8192 \
  -v sonarqube_data:/opt/sonarqube/data \
  -v sonarqube_logs:/opt/sonarqube/logs \
  -v sonarqube_extensions:/opt/sonarqube/extensions \
  -v sonarqube_temp:/opt/sonarqube/temp \
  sonarqube:community

echo "===== Container status ====="
docker ps

echo "===== SonarQube is starting ====="
echo "Run this command to watch logs:"
echo "docker logs -f sonarqube"
```

Required host limits:

| Setting | Required value |
| --- | --- |
| `vm.max_map_count` | At least `524288` |
| `fs.file-max` | At least `131072` |
| `nofile` | At least `131072` |
| `nproc` | At least `8192` |

## 8. Watch Startup Logs

Run:

```bash
docker logs -f sonarqube
```

Wait until you see:

```text
SonarQube is operational
```

Then press:

```text
Ctrl+C
```

`Ctrl+C` exits only the log view. It does not stop the container.

## 9. Check SonarQube Status

Manual check:

```bash
curl http://localhost:9000/api/system/status
```

During startup:

```json
{"status":"STARTING"}
```

When ready:

```json
{"status":"UP"}
```

Automatic check:

```bash
for i in {1..30}; do
  echo "Checking SonarQube status: attempt $i"

  RESPONSE=$(curl -s http://localhost:9000/api/system/status || true)
  echo "$RESPONSE"

  if echo "$RESPONSE" | grep -q '"status":"UP"'; then
    echo "SonarQube is ready."
    break
  fi

  sleep 10
done
```

## 10. Open SonarQube UI

Open from your browser:

```text
http://SONARQUBE_PUBLIC_IP:9000
```

Example:

```text
http://54.123.45.67:9000
```

Default login:

| Field | Value |
| --- | --- |
| Username | `admin` |
| Password | `admin` |

SonarQube asks you to change the password after first login.

Important:

The embedded H2 database is acceptable for learning and testing, but it is not suitable for production.

## 11. SonarQube UI: Generate Token for Jenkins

What we are doing:

Creating a SonarQube user token. Jenkins uses this token to send analysis results to SonarQube.

Path inside SonarQube:

```text
Profile icon
My Account
Security
Generate Tokens
```

Enter:

| Field | Value |
| --- | --- |
| Name | `jenkins-token` |
| Type | `User Token` |

Click:

```text
Generate
```

Important:

Copy the token immediately and save it securely. You will not be able to view the same token again.

## 12. Jenkins UI: Install SonarQube Plugin

What we are doing:

Installing the Jenkins plugin that adds SonarQube pipeline support and Jenkins system configuration fields.

Path in Jenkins:

```text
Manage Jenkins
Plugins
Available plugins
```

Search:

```text
SonarQube Scanner for Jenkins
```

Install it.

If Jenkins asks for restart:

```bash
sudo systemctl restart jenkins
```

Also verify these plugins are installed:

| Plugin | Why |
| --- | --- |
| `SonarQube Scanner for Jenkins` | Adds SonarQube pipeline integration |
| `Credentials` | Stores Jenkins credentials |
| `Plain Credentials` | Provides `Secret text` credential type |
| `Credentials Binding` | Allows credentials usage in pipelines |

## 13. Jenkins UI: Add SonarQube Token Credential

What we are doing:

Saving the SonarQube token in Jenkins as a `Secret text` credential.

Correct path:

```text
Manage Jenkins
Credentials
System
Global credentials (unrestricted)
Add Credentials
```

Credential values:

| Field | Correct value |
| --- | --- |
| Kind | `Secret text` |
| Scope | `Global` |
| Secret | Paste the SonarQube token |
| ID | `sonarqube-token` |
| Description | `SonarQube authentication token` |

Click:

```text
Create
```

Important:

The credential must be under `System -> Global credentials (unrestricted)`. Do not save it under your user credentials, a job, or a folder.

## 14. Jenkins UI: Configure SonarQube Server in System

What we are doing:

Telling Jenkins where the SonarQube server is and which token to use.

Find SonarQube private IP:

```text
AWS Console
EC2
sonarqube-server
Private IPv4 address
```

Example:

```text
172.31.30.50
```

Jenkins path:

```text
Manage Jenkins
System
SonarQube installations
Add SonarQube
```

Configure:

| Field | Correct value |
| --- | --- |
| Name | `SonarQube` |
| Server URL | `http://SONARQUBE_PRIVATE_IP:9000` |
| Server authentication token | `sonarqube-token` |

Example server URL:

```text
http://172.31.30.50:9000
```

Click:

```text
Save
```

Important:

The name `SonarQube` must match the Jenkinsfile:

```groovy
withSonarQubeEnv('SonarQube')
```

## 15. Test Jenkins to SonarQube Connectivity

What we are doing:

Confirming Jenkins EC2 can reach SonarQube EC2 using the private IP.

Add this inbound rule to the SonarQube security group:

| Type | Port | Source |
| --- | --- | --- |
| Custom TCP | `9000` | Jenkins security group |

SSH into Jenkins server:

```bash
ssh -i your-key.pem ec2-user@JENKINS_PUBLIC_IP
```

Run:

```bash
curl http://SONARQUBE_PRIVATE_IP:9000/api/system/status
```

Example:

```bash
curl http://172.31.30.50:9000/api/system/status
```

Expected:

```json
{"status":"UP"}
```

## 16. Jenkins UI: Configure SonarScanner in Tools

What we are doing:

Creating the scanner tool that the Jenkinsfile will call.

Jenkins path:

```text
Manage Jenkins
Tools
SonarQube Scanner installations
Add SonarQube Scanner
```

Configure:

| Field | Correct value |
| --- | --- |
| Name | `SonarScanner` |
| Install automatically | Checked |

Click:

```text
Save
```

Important:

The name `SonarScanner` must match the Jenkinsfile:

```groovy
def scannerHome = tool 'SonarScanner'
```

## 17. SonarQube UI: Configure Webhook

What we are doing:

Creating a webhook so SonarQube can call Jenkins when quality gate calculation is complete.

This is required when Jenkinsfile uses:

```groovy
waitForQualityGate()
```

First add this inbound rule to the Jenkins security group:

| Type | Port | Source |
| --- | --- | --- |
| Custom TCP | `8080` | SonarQube security group |

SonarQube path:

```text
Administration
Configuration
Webhooks
Create
```

Webhook values:

| Field | Correct value |
| --- | --- |
| Name | `Jenkins` |
| URL | `http://JENKINS_PRIVATE_IP:8080/sonarqube-webhook/` |

Example:

```text
http://172.31.20.40:8080/sonarqube-webhook/
```

Important:

Keep the final `/` at the end of the webhook URL.

## 18. Add Project Configuration

What we are doing:

Adding SonarQube project settings to the Git repository so `sonar-scanner` knows what to scan.

Create this file in the root of your Git repository:

```text
sonar-project.properties
```

Content:

```properties
sonar.projectKey=jenkins-demo
sonar.projectName=Jenkins Demo
sonar.projectVersion=1.0

sonar.sources=.
sonar.sourceEncoding=UTF-8

sonar.exclusions=**/node_modules/**,**/target/**,**/build/**,**/.git/**,**/vendor/**
```

Commit it:

```bash
git add sonar-project.properties
git commit -m "Add SonarQube configuration"
git push
```

## 19. Jenkinsfile Pipeline

What we are doing:

Running SonarQube analysis from Jenkins and stopping the pipeline if the quality gate fails.

Use this Jenkinsfile:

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

Name matching:

| Jenkinsfile value | Must match Jenkins UI |
| --- | --- |
| `tool 'SonarScanner'` | `Manage Jenkins -> Tools -> SonarScanner` |
| `withSonarQubeEnv('SonarQube')` | `Manage Jenkins -> System -> SonarQube` |

## 20. Daily SonarQube Commands

Check running container:

```bash
docker ps
```

Check stopped containers:

```bash
docker ps -a
```

View live logs:

```bash
docker logs -f sonarqube
```

View last 200 log lines:

```bash
docker logs --tail 200 sonarqube
```

Restart SonarQube:

```bash
docker restart sonarqube
```

Stop SonarQube:

```bash
docker stop sonarqube
```

Start SonarQube:

```bash
docker start sonarqube
```

Check application status:

```bash
curl http://localhost:9000/api/system/status
```

Check memory:

```bash
free -h
docker stats --no-stream
```

Check disk:

```bash
df -h
docker system df
```

## 21. Stop EC2 After Practice

What we are doing:

Stopping EC2 to avoid unnecessary AWS credit usage.

AWS path:

```text
EC2
Instances
Select sonarqube-server
Instance state
Stop instance
```

When the instance starts again, Docker should start automatically and the SonarQube container should start because it was created with:

```bash
--restart unless-stopped
```

## 22. Troubleshooting

### Browser Cannot Open SonarQube

Check container:

```bash
docker ps
```

Check local port:

```bash
curl http://localhost:9000
```

Check API:

```bash
curl http://localhost:9000/api/system/status
```

Check security group:

```text
Port 9000 must allow your IP.
Use http, not https.
```

Check logs:

```bash
docker logs -f sonarqube
```

### SonarQube Container Fails to Start

Check Docker service:

```bash
sudo systemctl status docker --no-pager
```

Check required kernel settings:

```bash
sysctl vm.max_map_count
sysctl fs.file-max
```

Expected:

```text
vm.max_map_count = 524288
fs.file-max = 131072
```

### Jenkins Token Dropdown Shows Only None

Problem:

```text
After adding the token in global credentials, the SonarQube token dropdown still shows only:
- none -
```

Reason:

Jenkins cannot find an eligible `Secret text` credential in the correct credentials store.

Fastest fix:

```text
On the same SonarQube configuration screen:

1. Click + Add beside the dropdown.
2. Select Jenkins.
3. Enter the credential details.
4. Click Add.
5. Open the Server authentication token dropdown again.
6. Select sonarqube-token.
```

Correct credential path:

```text
Manage Jenkins
Credentials
System
Global credentials (unrestricted)
Add Credentials
```

Correct values:

| Field | Correct value |
| --- | --- |
| Kind | `Secret text` |
| Scope | `Global` |
| Secret | SonarQube-generated token |
| ID | `sonarqube-token` |
| Description | `SonarQube token` |

It must not be under:

```text
Your username / User credentials
A job
A folder
System scope
```

These credential types will not appear in the SonarQube token dropdown:

```text
Username with password
SSH Username with private key
Secret file
Certificate
```

Required plugins:

```text
SonarQube Scanner for Jenkins
Credentials
Plain Credentials
Credentials Binding
```

If a plugin was recently installed or updated:

```bash
sudo systemctl restart jenkins
```

Then reload:

```text
1. Open Manage Jenkins -> System.
2. Press Ctrl + Shift + R.
3. Open the token dropdown again.
4. Select sonarqube-token.
5. Click Save.
```

Correct final Jenkins System configuration:

| Field | Correct value |
| --- | --- |
| Name | `SonarQube` |
| Server URL | `http://SONARQUBE_PRIVATE_IP:9000` |
| Server authentication token | `sonarqube-token` |

## 23. Final Checklist

Before running Jenkins pipeline:

```text
[ ] SonarQube EC2 is Amazon Linux 2023
[ ] Docker service is running
[ ] sonarqube container is running
[ ] Port 9000 is open from your IP
[ ] http://SONARQUBE_PUBLIC_IP:9000 opens in browser
[ ] /api/system/status returns {"status":"UP"}
[ ] SonarQube token was generated
[ ] Jenkins has SonarQube Scanner for Jenkins plugin
[ ] Jenkins credential sonarqube-token exists as Secret text
[ ] Jenkins System has SonarQube server named SonarQube
[ ] Jenkins Tools has scanner named SonarScanner
[ ] Jenkins can reach SonarQube private IP on port 9000
[ ] Jenkins security group allows port 8080 from SonarQube security group
[ ] SonarQube webhook URL ends with /sonarqube-webhook/
[ ] sonar-project.properties exists in Git repository root
[ ] Jenkinsfile uses tool 'SonarScanner'
[ ] Jenkinsfile uses withSonarQubeEnv('SonarQube')
```
