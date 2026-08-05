pipeline {
        agent { 
            label 'linux-docker' 
            }
stages {
    stage('Checkout') {
        steps {
             checkout scm 
        }
}
    stage('Build and Unit Test') {
        steps { 
            sh 'mvn clean verify' 
        }
}
stage('SonarQube Analysis') {
        steps {
            withSonarQubeEnv('SonarQube-Prod') {
        sh 'mvn sonar:sonar -Dsonar.projectKey=customer-service'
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
stage('Build and Push Image') {
    steps {
        sh 'docker build -t customer-service:${BUILD_NUMBER} .'
        sh 'docker push <ECR-URL>/customer-service:${BUILD_NUMBER}'
    }
}
stage('Deploy to EKS') {
    steps {
             sh 'helm upgrade --install customer-service ./helm/customer-service'
       }
    }
 }
}

