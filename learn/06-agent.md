# NODES

manage--> nodes--->Add, remove, control and monitor the various nodes that Jenkins runs jobs on.
machine that belongs to jenkins environment and can run jenkins jobs

a node can be:

- controller node
- ec2-node
- k8s pod node

Both the Jenkins controller and connected agents are technically nodes.

## AGENT

An agent is a worker node that executes jobs on behalf of the controller.

- Controller decides what to run.
- Agent performs the work.

### step-1

- manage--> nodes--->create new
- Agent name: docker-agent-01
- Labels: linux, docker
- executores:2 (no of jobs machine can run parallel)
- Launch method: jenkins controller will launch agent using ssh (add in credentials)
- Remote root directory: workspace where build build will run
- Tools: Git, Java, Maven, Docker (need to install) -- plugins of these on controller

### step-2

Run this pipeline on an available agent containing the docker label.

```groovy
agent {
    label 'docker'
}
```

The agent directive specifies where an entire pipeline (id placed above stages)or an individual stage will execute(id placed in specific stage).

## EXECUTOR

The number of executors determines the number of concurrent tasks that can run on that node.
An executor is one execution slot on a node.
One executor = One build can run at a time

Suppose an agent has two executors:

```text
Agent: linux-agent
Executors: 2

Executor 1 → Running frontend build
Executor 2 → Running backend build
```

Two jobs can run simultaneously.

When a third job arrives:

```text
Executor 1 → Busy
Executor 2 → Busy
Build #3   → Waiting in queue
```

When one executor becomes available, Jenkins assigns the waiting build to it.

based on cpu,memeory,disk i/o,build loads - give executores for agent

## WORKSPACE

directory on slected node where build will run
/home/ec-user/jenkins --> define in manage-->node-->configure

in this repo:

- jenkins will clone thegit repo
- compile the app code
- download dependencies
- run tests
- create war/jar files
- build docker image

```text
Workspace
├── Jenkinsfile
├── pom.xml
├── src/
├── target/
│   └── app.jar
└── Dockerfile
```

when build is allocated to node based on label-->build will first wait in build queue-->jenkins will create workpsace for the build -->where checked-out files and build operations can be handled.

```text
Node      = Machine
Agent     = Jenkins worker running on the machine
Executor  = Execution slot on that worker
Workspace = Directory where the job performs its work
```

## Build Queue

The build queue contains jobs waiting for an available executor.

```text
      run build
       ↓
New build request
       ↓
Jenkins checks matching agents based on labels
       ↓
Is an executor available on matched node?
   ┌───────┴────────┐
   │                │
  Yes               No
   │                │
Run build      Put build in queue
```

build will in queue if :

- no matched labels agents
- matched labes agenta oare offline
- all executors in agent are busy

## Build number

job is user cinfigured template --> build is one execution of job --> every execution of job receives a number

BUILD_NUMBER is one of Jenkins’ automatically provided environment variables, access--> ${BUILD_NUMBER} -->gives current build num

## BUILD HISTORY

Build history records previous pipeline executions.

It can show:

- Build number
- Start time
- Duration
- Success or failure
- Console logs
- Git commit information
- Parameters used
- Test results
- Archived artifacts
- Person or event that triggered the build

Common Jenkins results:

```text
SUCCESS  → All required steps completed
FAILURE  → A required step failed
UNSTABLE → Build completed, but issues such as test failures exist
ABORTED  → Build was manually or automatically stopped
```

## TROUBLESHOOTING

```text
Latest deployment failed
       ↓
Open the build number
       ↓
Check console logs
       ↓
Find the failed stage and command
```

## ARTIFACT

artficat is output produced by build that you want to preserver

- java jar
- war file
- zip file
- terraform plan -no-color > terraform-plan.txt storing plan as artifact

```text
Source code
    ↓
Maven build
    ↓
target/payment-service.jar      --> The JAR file is the build artifact.
```

Archiving an artifact in Jenkins

```groovy
stage('Archive') {
    steps {
        archiveArtifacts artifacts: 'target/*.jar',
                         fingerprint: true
    }
}
```

this copies the jar file from temp workspace storage to jenkins managed build storage,which can be downloaded from build later

Workspace:Temporary working area used during execution.

Artifact:Important output preserved after the execution.

For small projects, artifacts may be archived directly in Jenkins.

In production, teams often publish them to dedicated repositories:

```text
JAR/WAR     → Nexus or JFrog Artifactory
Docker image → ECR, Docker Hub or another registry
Helm chart   → OCI registry or chart repository
```
