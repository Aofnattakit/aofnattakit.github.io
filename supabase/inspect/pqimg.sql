select (select count(*) from storage.buckets where id='pq-img' and public=false) as bucket_private, (select count(*) from storage.objects where bucket_id='pq-img') as objects;
