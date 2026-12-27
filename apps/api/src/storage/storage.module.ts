import { Global, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LocalStorageAdapter } from './local-storage.adapter';
import { OBJECT_STORAGE, type ObjectStorage } from './object-storage.interface';
import { S3StorageAdapter } from './s3-storage.adapter';

@Global()
@Module({
  providers: [
    {
      provide: OBJECT_STORAGE,
      inject: [ConfigService],
      useFactory: (config: ConfigService): ObjectStorage => {
        const useS3 = !!config.get<string>('S3_BUCKET');
        new Logger('StorageModule').log(`Uploaded files are kept ${useS3 ? 'in the S3 bucket' : 'on this server'}`);
        return useS3 ? new S3StorageAdapter(config) : new LocalStorageAdapter(config);
      },
    },
  ],
  exports: [OBJECT_STORAGE],
})
export class StorageModule {}
