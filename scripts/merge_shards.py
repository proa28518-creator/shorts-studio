#!/usr/bin/env python3
import argparse, glob, os, subprocess, sys

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--shards-dir', required=True)
    ap.add_argument('--expected', type=int, required=True)
    ap.add_argument('--out', required=True)
    args = ap.parse_args()

    shards = sorted(glob.glob(os.path.join(args.shards_dir, '**', 'shard_*.mp4'), recursive=True))
    print(f'Found {len(shards)} / {args.expected} shards:', [os.path.basename(s) for s in shards])
    if len(shards) != args.expected:
        sys.exit(f'ERROR: Expected {args.expected} shards, got {len(shards)}')

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    list_path = os.path.join(os.path.dirname(os.path.abspath(args.out)), 'concat_list.txt')
    with open(list_path, 'w') as f:
        for s in shards:
            f.write(f"file '{os.path.abspath(s)}'\n")

    subprocess.run([
        'ffmpeg', '-y', '-f', 'concat', '-safe', '0', '-i', list_path,
        '-c', 'copy', '-movflags', '+faststart', args.out
    ], check=True)
    subprocess.run([
        'ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_frames',
        '-show_entries', 'stream=nb_read_frames,r_frame_rate,width,height',
        '-of', 'default=nw=1', args.out
    ], check=True)

if __name__ == '__main__':
    main()
