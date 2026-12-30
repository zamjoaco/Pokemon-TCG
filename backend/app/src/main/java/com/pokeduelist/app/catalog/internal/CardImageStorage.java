package com.pokeduelist.app.catalog.internal;

import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.NoSuchBucketException;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;

/** Card images in an S3 bucket. Uses only the standard S3 API, so the server behind it can change. */
final class CardImageStorage {
    private final S3Client s3;
    private final String bucket;

    CardImageStorage(S3Client s3, String bucket) {
        this.s3 = s3;
        this.bucket = bucket;
    }

    void createBucketIfMissing() {
        try {
            s3.headBucket(request -> request.bucket(bucket));
        } catch (NoSuchBucketException missing) {
            s3.createBucket(request -> request.bucket(bucket));
        }
    }

    boolean exists(String key) {
        try {
            s3.headObject(request -> request.bucket(bucket).key(key));
            return true;
        } catch (NoSuchKeyException missing) {
            return false;
        }
    }

    void storePng(String key, byte[] image) {
        s3.putObject(request -> request.bucket(bucket).key(key).contentType("image/png"), RequestBody.fromBytes(image));
    }

    ResponseInputStream<GetObjectResponse> openPng(String key) {
        return s3.getObject(request -> request.bucket(bucket).key(key));
    }
}
