options : configures pipeline-specific properties and behaviors
            pipleline level applied to entire pipeline or stage level applied to specific stage

timeout: Sets a maximum execution time limit before the pipeline automatically aborts.

        options {
             timeout(time: 1, unit: 'HOURS')
             }

ansiColor: Enables ANSI color terminal outputs in the build log (requires the AnsiColor plugin).        
        options { 
            ansiColor('xterm')
             }

buildDiscarder: Automatically discards old build logs and artifacts to save disk space.

        options {
             buildDiscarder(logRotator(numToKeepStr: '10'))
              }

retry: Retries the entire stage a specific number of times upon failure.
        options { 
            retry(3)
             }              