import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("n: ");
        int n = sc.nextInt();
        System.out.println();
        for (int i = 1; i <= n; i++) {
            if (i % 3 == 0) {
                continue;             // pula só esta volta
            }
            System.out.print(i + " ");
        }
        System.out.println();
    }
}
