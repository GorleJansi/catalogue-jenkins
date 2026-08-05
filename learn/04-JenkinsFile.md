pipeline {
    agent any                                       #Defines where the pipeline or stage runs.
    stages {
       stage('checkout') {
            steps {
                checkout scm
            }
        }
        stage('build') {
            steps {
                sh 'mvn clean package '
            }
        }
        stage('test') {
            steps {
                sh 'mvn test '
            }
        }
    }
}


agents:

agent any       - run on any agent who has executores free
agent {         - run on specific agent matching label of agent ; add build to buildqueue when agent executore are ready will execute
    label "docker-agent"
}

stage('Deploy') {
    agent {                             - This specific stage will run on specific selected agent
        label 'eks-agent'
    }
    steps {
        sh 'helm upgrade --install app ./helm'
    }
}

