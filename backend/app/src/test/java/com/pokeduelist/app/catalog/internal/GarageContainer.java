package com.pokeduelist.app.catalog.internal;

import java.io.IOException;
import java.util.Arrays;
import org.testcontainers.containers.Container;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.utility.DockerImageName;
import org.testcontainers.utility.MountableFile;

/** Single-node Garage with one bucket and one key that owns it. */
final class GarageContainer extends GenericContainer<GarageContainer> {
    static final String REGION = "garage";
    static final String BUCKET = "card-images";
    static final String ACCESS_KEY = "GK0123456789abcdef01234567";
    static final String SECRET_KEY = "0123456789abcdef".repeat(4);
    private static final int S3_PORT = 3900;

    GarageContainer() {
        super(DockerImageName.parse("dxflrs/garage:v2.6.0"));
        withCopyFileToContainer(MountableFile.forClasspathResource("catalog/garage.toml"), "/etc/garage.toml");
        withEnv("GARAGE_RPC_SECRET", "fedcba9876543210".repeat(4));
        withExposedPorts(S3_PORT);
        // The image has no shell, so a port check inside the container is not possible.
        waitingFor(Wait.forLogMessage(".*S3 API server listening.*", 1));
    }

    @Override
    public void start() {
        super.start();
        String nodeId = garage("node", "id", "--quiet").strip().split("@")[0];
        garage("layout", "assign", "-z", "dc1", "-c", "1G", nodeId);
        garage("layout", "apply", "--version", "1");
        garage("key", "import", ACCESS_KEY, SECRET_KEY, "--yes");
        garage("bucket", "create", BUCKET);
        garage("bucket", "allow", "--read", "--write", "--owner", BUCKET, "--key", ACCESS_KEY);
    }

    String endpoint() {
        return "http://" + getHost() + ":" + getMappedPort(S3_PORT);
    }

    void allowKeyToCreateBuckets() {
        garage("key", "allow", "--create-bucket", ACCESS_KEY);
    }

    private String garage(String... arguments) {
        String[] command = new String[arguments.length + 1];
        command[0] = "/garage";
        System.arraycopy(arguments, 0, command, 1, arguments.length);
        try {
            Container.ExecResult result = execInContainer(command);
            if (result.getExitCode() != 0) {
                throw new IllegalStateException(Arrays.toString(arguments) + " failed: " + result.getStderr());
            }
            return result.getStdout();
        } catch (IOException exception) {
            throw new IllegalStateException(exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(exception);
        }
    }
}
