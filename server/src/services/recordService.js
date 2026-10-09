const matchExperimentsWithRepositories = (
    experiments,
    repositories
) => {
    return experiments.map((experiment) => {
        const matchedRepository = repositories.find(
            (repo) =>
                repo.name === experiment.repositoryName
        );

        return {
            experimentNumber: experiment.experimentNumber,
            experimentTitle: experiment.experimentTitle,
            repositoryName: experiment.repositoryName,
            githubUrl: experiment.githubUrl,
            matched: !!matchedRepository,
            repositoryUrl: matchedRepository
                ? matchedRepository.htmlUrl
                : null
        };
    });
};

module.exports = {
    matchExperimentsWithRepositories
};