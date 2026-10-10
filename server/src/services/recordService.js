const matchExperimentsWithRepositories = (experiments, repositories) => {
    return experiments.map((experiment) => {
        const matchedRepository = repositories.find(
            (repo) => repo.name === experiment.repositoryName
        );

        return {
            experimentNumber: experiment.experimentNumber,
            experimentTitle: experiment.experimentTitle,
            repositoryName: experiment.repositoryName,
            githubUrl: matchedRepository
                ? matchedRepository.htmlUrl
                : null,
            matched: !!matchedRepository
        };
    });
};

module.exports = {
    matchExperimentsWithRepositories
};