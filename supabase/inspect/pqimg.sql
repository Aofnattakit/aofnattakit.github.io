select id, public, file_size_limit from storage.buckets where id='pq-img';
select count(*) as pq_img_objects from storage.objects where bucket_id='pq-img';
