package main

import (
	"context"

	dockersdk "github.com/fsouza/go-dockerclient"
)

type dockerBackend interface {
	listContainers(ctx context.Context) ([]dockersdk.APIContainers, error)
	listImages(ctx context.Context) ([]dockersdk.APIImages, error)
	runContainer(ctx context.Context, body runBody) (string, error)
	startContainer(ctx context.Context, id string) error
	stopContainer(ctx context.Context, id string) error
	removeContainer(ctx context.Context, id string, force bool) error
	streamLogs(ctx context.Context, id string, ws *wsWriter) error
}

type realBackend struct {
	cli *dockersdk.Client
}

func (r *realBackend) listContainers(ctx context.Context) ([]dockersdk.APIContainers, error) {
	return r.cli.ListContainers(dockersdk.ListContainersOptions{All: true, Context: ctx})
}

func (r *realBackend) listImages(ctx context.Context) ([]dockersdk.APIImages, error) {
	return r.cli.ListImages(dockersdk.ListImagesOptions{Context: ctx})
}

func (r *realBackend) runContainer(ctx context.Context, body runBody) (string, error) {
	cfg := &dockersdk.Config{
		Image:  body.Image,
		Cmd:    body.Cmd,
		Env:    body.Env,
		Labels: body.Labels,
	}
	hostCfg := &dockersdk.HostConfig{}
	if body.PortPublish != "" {
		hostCfg.PortBindings = portMap(body.PortPublish)
	}
	c, err := r.cli.CreateContainer(dockersdk.CreateContainerOptions{
		Name:       body.Name,
		Config:     cfg,
		HostConfig: hostCfg,
		Context:    ctx,
	})
	if err != nil {
		return "", err
	}
	if err := r.cli.StartContainerWithContext(c.ID, nil, ctx); err != nil {
		return "", err
	}
	return c.ID, nil
}

func (r *realBackend) startContainer(ctx context.Context, id string) error {
	return r.cli.StartContainerWithContext(id, nil, ctx)
}

func (r *realBackend) stopContainer(ctx context.Context, id string) error {
	return r.cli.StopContainerWithContext(id, 10, ctx)
}

func (r *realBackend) removeContainer(ctx context.Context, id string, force bool) error {
	return r.cli.RemoveContainer(dockersdk.RemoveContainerOptions{
		ID:            id,
		RemoveVolumes: true,
		Force:         force,
		Context:       ctx,
	})
}

func (r *realBackend) streamLogs(ctx context.Context, id string, ws *wsWriter) error {
	return r.cli.Logs(dockersdk.LogsOptions{
		Context:       ctx,
		Container:     id,
		OutputStream:  ws,
		ErrorStream:   ws,
		Follow:        true,
		Stdout:        true,
		Stderr:        true,
		Tail:          "200",
		RawTerminal:   false,
	})
}
