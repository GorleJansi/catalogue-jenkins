pipeline {
    agent {
        node {
            label 'AGENT-1'
        }
    }

    environment {
        COURSE = 'Jenkins'
        APP_VERSION = ''
        ACC_ID = '704887592073'
        PROJECT = 'roboshop'
        COMPONENT = 'catalogue'
    }

    options {
        timeout(time: 10, unit: 'MINUTES')
        disableConcurrentBuilds()
    }

    stages {
        stage('Read Version') {
            steps {
                dir('catalogue') {
                    script {
                        def packageJSON = readJSON file: 'package.json'
                        env.APP_VERSION = packageJSON.version
                        echo "app version: ${env.APP_VERSION}"
                    }
                }
            }
        }

        stage('Install Dependencies') {
            steps {
                dir('catalogue') {
                    sh 'npm install --include=dev'
                }
            }
        }

        stage('Unit Test') {
            steps {
                dir('catalogue') {
                    sh 'npm test'
                }
            }
        }

        stage('Sonar Scan') {
            environment {
                SCANNER_HOME = tool 'sonar-8.0'
            }
            steps {
                dir('catalogue') {
                    withSonarQubeEnv('sonar-server') {
                        sh "${SCANNER_HOME}/bin/sonar-scanner"
                    }
                }
            }
        }

        stage('Quality Gate') {
            steps {
                timeout(time: 1, unit: 'HOURS') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }
    }

    post {
        always {
            echo 'Pipeline finished'
            cleanWs()
        }
        success {
            echo 'Pipeline completed successfully'
        }
        failure {
            echo 'Pipeline failed'
        }
        aborted {
            echo 'Pipeline was aborted'
        }
    }
}
