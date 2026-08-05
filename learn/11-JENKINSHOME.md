# Jenkins Home Directory - `$JENKINS_HOME`

`JENKINS_HOME` is the main directory where the Jenkins controller stores its persistent information.

It can contain:

```text
JENKINS_HOME/
├── config.xml
├── credentials.xml
├── jobs/
├── builds/
├── plugins/
├── users/
├── nodes/
├── secrets/
├── workspace/
├── fingerprints/
└── logs/
```

Jenkins describes `JENKINS_HOME` as the root directory used for configuration, build records and archived information.

Common Linux package installations use:

```text
/var/lib/jenkins
```

The location depends on the installation method.

## Important Contents

### `config.xml`

Contains Jenkins global configuration.

```text
$JENKINS_HOME/config.xml
```

### `jobs/`

Contains job configurations and job-related build information.

```text
$JENKINS_HOME/jobs/frontend-pipeline/
```

### `plugins/`

Contains installed Jenkins plugins.

```text
$JENKINS_HOME/plugins/
```

Jenkins stores downloaded plugins in this area, generally using `.jpi` files.

### `users/`

Contains Jenkins user information.

### `secrets/`

Contains sensitive internal Jenkins data.

Do not manually edit, expose or copy this directory insecurely.

### `workspace/`

Contains job working directories when workspaces are located on the controller.

Agent workspaces are normally stored on their respective agent machines.

### `builds/`

Contains build records, depending on the job structure.

```text
builds/
└── 45/
    ├── build.xml
    ├── log
    └── archive/
```

## Why `$JENKINS_HOME` Is Important

If it is lost without a backup, you may lose:

- Job configurations
- Credentials
- Plugins
- Users
- Build history
- Jenkins configuration
- Archived artifacts
- Agent configuration

A backup of the complete `$JENKINS_HOME` can preserve the Jenkins controller for recovery, although production backup strategies may exclude safely reproducible data to reduce backup size.
