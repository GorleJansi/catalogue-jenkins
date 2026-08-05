pipeline {
    agent any                     #till here pre build stage
    stages {
        stage('build') {      
            steps {
                echo " building.."
            }
        }    
        stage('test') {
            steps {
                echo "  Testing.."
            }   
            post {
                sucess { echo " testing sucess"}
            }  
        }
        stage('deploying') {
            steps {
                echo " deploying.."
            }
        }
    }                                            #till here build stage
    post {
        sucess {                                #runs when pipeline is success,
            echo "pipeline is success"                  
        }
        failure {                               # run when pipeline failed
            echo "pipeline is failure"
        }
        always {                                #run everytime whether success or failure
            cleanws()                           # clean workspace
        }
        unstable {
        echo "Run when build is unstable, like test failures"
        }

        aborted {
            echo "Run when build is stopped manually"
        }

        cleanup {
            echo "Run at the very end"
        }
    }                                            #till here post build 
}