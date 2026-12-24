update storage.buckets
set allowed_mime_types=array[
  'image/jpeg','image/png','image/webp',
  'audio/webm','audio/ogg','audio/mpeg',
  'application/pdf','text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword'
],file_size_limit=8388608
where id='chat-media';
